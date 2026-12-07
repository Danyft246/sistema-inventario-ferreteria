from decimal import Decimal

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, or_, select, text

from ..core.security import Actor, Admin, Db
from ..models import Category, Movement, Product, Supplier, Unit
from ..schemas.catalog import CategoryInput, CategoryPatch, ProductCreate, ProductPatch, SupplierInput, SupplierPatch, UnitInput
from ..services.movements import MovementService
from ..services.quantities import quantity_rule
from ..services.records import (
    apply_changes, audit, commit, contains, flush, get_record, name_key, paginate, versioned_changes,
)
from .presenters import category_view, product_view, supplier_view, unit_view

router = APIRouter()


def order_for(model, sort):
    if sort == "recent":
        first_column = model.created_at.desc()
    elif sort == "old":
        first_column = model.created_at.asc()
    else:
        first_column = func.lower(model.name)
    return [first_column, model.id]


def check_unique(db, model, column, value, field, message, own_id=None):
    existing = db.scalar(select(model).where(column == value))
    if existing and existing.id != own_id:
        raise HTTPException(409, {"message": message, "field": field})


def lock_catalog(db):
    db.execute(text("SELECT pg_advisory_xact_lock(8127021)"))


@router.get("/categorias")
def categories(
    db: Db, actor: Actor, q: str = "", active: bool | None = None, sort: str = "recent",
    page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50),
):
    employee = actor.role == "employee"
    statement = select(Category)
    if employee or active is True:
        statement = statement.where(Category.active.is_(True))
    elif active is False:
        statement = statement.where(Category.active.is_(False))
    if q:
        statement = statement.where(contains(Category.name, q))
    def show_category(row):
        return category_view(db, row, employee)

    return paginate(db, statement, order_for(Category, sort), page, size, show_category)


@router.get("/categorias/{record_id}")
def category(record_id: int, db: Db, actor: Admin):
    return category_view(db, get_record(db, Category, record_id), False)


@router.post("/categorias", status_code=201)
def create_category(data: CategoryInput, db: Db, actor: Admin):
    key = name_key(data.name)
    check_unique(db, Category, Category.name_key, key, "name", "Esta categoría ya existe.")
    category = Category(name=data.name, name_key=key, description=data.description)
    db.add(category)
    flush(db)
    audit(db, actor, "categorias", "creacion", category, category.name)
    commit(db)
    return category_view(db, category, False)


@router.patch("/categorias/{record_id}")
def edit_category(record_id: int, data: CategoryPatch, db: Db, actor: Admin):
    lock_catalog(db)
    category = get_record(db, Category, record_id, lock=True)
    changes = versioned_changes(category, data, nullable=("description",))
    if changes.get("active") is False:
        count = db.scalar(select(func.count(Product.id)).where(Product.category_id == record_id, Product.active.is_(True)))
        if count:
            raise HTTPException(409, {"message": f"La categoría tiene {count} productos activos.", "active_count": count})
    if "name" in changes:
        key = name_key(changes["name"])
        check_unique(db, Category, Category.name_key, key, "name", "Esta categoría ya existe.", record_id)
        category.name_key = key
    apply_changes(db, actor, "categorias", category, category.name, changes)
    commit(db)
    return category_view(db, category, False)


@router.get("/unidades-medida")
def units(db: Db, actor: Actor):
    return [unit_view(unit) for unit in db.scalars(select(Unit).order_by(Unit.name)).all()]


@router.post("/unidades-medida", status_code=201)
def create_unit(data: UnitInput, db: Db, actor: Admin):
    key = name_key(data.name)
    check_unique(db, Unit, Unit.name_key, key, "name", "Esta unidad ya existe.")
    unit = Unit(name=data.name, name_key=key, decimal_allowed=data.decimal_allowed)
    db.add(unit)
    commit(db)
    return unit_view(unit)


@router.get("/proveedores")
def suppliers(
    db: Db, actor: Actor, q: str = "", active: bool | None = None, sort: str = "name",
    page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50),
):
    employee = actor.role == "employee"
    statement = select(Supplier)
    if employee:
        statement = statement.where(Supplier.active.is_(True))
    elif active is not None:
        statement = statement.where(Supplier.active == active)
    if q:
        statement = statement.where(or_(contains(Supplier.name, q), contains(Supplier.ruc, q)))
    def show_supplier(row):
        return supplier_view(row, employee)

    return paginate(db, statement, order_for(Supplier, sort), page, size, show_supplier)


@router.get("/proveedores/{record_id}")
def supplier(record_id: int, db: Db, actor: Admin):
    return supplier_view(get_record(db, Supplier, record_id))


def check_ruc(db, ruc, own_id=None):
    prior = db.scalar(select(Supplier).where(Supplier.ruc == ruc))
    if prior and prior.id != own_id:
        raise HTTPException(409, {"message": f"Este RUC ya está registrado para {prior.name}.", "field": "ruc"})


@router.post("/proveedores", status_code=201)
def create_supplier(data: SupplierInput, db: Db, actor: Admin):
    check_ruc(db, data.ruc)
    record = Supplier(
        name=data.name,
        ruc=data.ruc,
        address=data.address,
        contact=data.contact,
        phone=data.phone,
        email=data.email,
    )
    db.add(record)
    flush(db)
    audit(db, actor, "proveedores", "creacion", record, record.name)
    commit(db)
    return supplier_view(record)


@router.patch("/proveedores/{record_id}")
def edit_supplier(record_id: int, data: SupplierPatch, db: Db, actor: Admin):
    record = get_record(db, Supplier, record_id, lock=True)
    changes = versioned_changes(record, data, nullable=("address", "contact", "phone", "email"))
    if "ruc" in changes:
        check_ruc(db, changes["ruc"], record_id)
    apply_changes(db, actor, "proveedores", record, record.name, changes)
    commit(db)
    return supplier_view(record)


@router.get("/productos")
def products(
    db: Db, actor: Actor, q: str = "", category_id: int | None = None, active: bool | None = None,
    stock: str = "", sort: str = "name", page: int = Query(1, ge=1), size: int = Query(10, ge=1, le=50),
):
    statement = select(Product)
    if actor.role == "employee":
        statement = statement.where(Product.active.is_(True))
    elif active is not None:
        statement = statement.where(Product.active == active)
    if category_id:
        statement = statement.where(Product.category_id == category_id)
    if q:
        statement = statement.where(contains(Product.name, q))
    if stock == "bajo":
        statement = statement.where(Product.stock <= Product.stock_minimum, Product.active.is_(True))
    elif stock == "sin_stock":
        statement = statement.where(Product.stock == 0)
    def show_product(row):
        return product_view(db, row)

    return paginate(db, statement, order_for(Product, sort), page, size, show_product)


@router.get("/productos/{record_id}")
def product(record_id: int, db: Db, actor: Actor):
    row = get_record(db, Product, record_id)
    if actor.role == "employee" and not row.active:
        raise HTTPException(404, "El producto no está disponible.")
    return product_view(db, row)


def category_for_product(db, category_id, require_active):
    category = db.get(Category, category_id)
    if category is None or (require_active and not category.active):
        raise HTTPException(422, {"message": "Selecciona una categoría activa.", "field": "category_id"})
    return category


def unit_for_product(db, unit_id):
    unit = db.get(Unit, unit_id)
    if unit is None:
        raise HTTPException(422, {"message": "Selecciona una unidad de medida.", "field": "unit_id"})
    return unit


@router.post("/productos", status_code=201)
def create_product(data: ProductCreate, db: Db, actor: Admin):
    lock_catalog(db)
    category_for_product(db, data.category_id, True)
    unit = unit_for_product(db, data.unit_id)
    quantity_rule(unit).validate(data.stock_minimum, "stock_minimum")
    record = Product(
        name=data.name,
        description=data.description,
        category_id=data.category_id,
        unit_id=data.unit_id,
        stock_minimum=data.stock_minimum,
        price=data.price,
        stock=Decimal(0),
    )
    db.add(record)
    flush(db)
    if data.initial_stock:
        MovementService(db, actor).opening(record, data.initial_stock)
    audit(db, actor, "productos", "creacion", record, record.name)
    commit(db)
    return product_view(db, record)


@router.patch("/productos/{record_id}")
def edit_product(record_id: int, data: ProductPatch, db: Db, actor: Admin):
    lock_catalog(db)
    record = get_record(db, Product, record_id, lock=True)
    changes = versioned_changes(record, data, nullable=("description", "price"))
    if changes.get("active") is False and record.stock > 0:
        unit = db.get(Unit, record.unit_id)
        raise HTTPException(409, {"message": f"El producto aún tiene {record.stock.normalize():f} {unit.name} en stock."})
    category_id = changes.get("category_id", record.category_id)
    product_will_be_active = changes.get("active", record.active)
    if "category_id" in changes or product_will_be_active:
        category_for_product(db, category_id, True)
    else:
        category_for_product(db, category_id, False)
    if "unit_id" in changes:
        movement = db.scalar(select(Movement.id).where(Movement.product_id == record_id).limit(1))
        if movement:
            raise HTTPException(422, {"message": "La unidad está vinculada al historial de este producto.", "field": "unit_id"})
    unit = unit_for_product(db, changes.get("unit_id", record.unit_id))
    quantity_rule(unit).validate(changes.get("stock_minimum", record.stock_minimum), "stock_minimum")
    apply_changes(db, actor, "productos", record, record.name, changes)
    commit(db)
    return product_view(db, record)

