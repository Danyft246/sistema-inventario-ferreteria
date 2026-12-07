from sqlalchemy import func, select

from ..models import Account, Category, Product, Supplier, Unit


def attributes(record, *fields):
    result = {"id": record.id, "created_at": record.created_at}
    for name in fields:
        result[name] = getattr(record, name)
    return result


def account_view(account):
    return attributes(account, "username", "first_name", "last_name", "role", "active", "version")


def unit_view(unit):
    return attributes(unit, "name", "decimal_allowed")


def category_view(db, category, employee):
    statement = select(func.count(Product.id)).where(Product.category_id == category.id)
    active_count = db.scalar(statement.where(Product.active.is_(True)))
    total = active_count
    if not employee:
        total = db.scalar(statement)
    result = attributes(category, "name", "description", "active", "version")
    result["product_count"] = total
    result["active_product_count"] = active_count
    return result


def supplier_view(supplier, employee=False):
    fields = ("name", "ruc")
    if not employee:
        fields += ("active", "version", "address", "contact", "phone", "email")
    return attributes(supplier, *fields)


def product_view(db, product):
    result = attributes(
        product, "name", "description", "category_id", "unit_id", "active", "version",
        "stock", "stock_minimum", "price",
    )
    category = db.get(Category, product.category_id)
    unit = db.get(Unit, product.unit_id)
    result["category"] = category.name
    result["unit"] = unit_view(unit)

    if product.stock == 0:
        result["stock_status"] = "sin_stock"
    elif product.stock <= product.stock_minimum:
        result["stock_status"] = "bajo"
    else:
        result["stock_status"] = "disponible"

    return result


def person(account):
    return f"{account.first_name} {account.last_name}"


def movement_view(db, movement):
    supplier_name = None
    if movement.supplier_id:
        supplier = db.get(Supplier, movement.supplier_id)
        if supplier is not None:
            supplier_name = supplier.name
    actor = db.get(Account, movement.actor_id)
    result = attributes(
        movement, "product_id", "product_name", "unit_name", "actor_id", "kind", "direction",
        "quantity", "stock_before", "stock_after", "reason", "note", "opening",
    )
    result["actor"] = person(actor)
    result["supplier"] = supplier_name
    return result


def audit_view(db, entry):
    result = attributes(entry, "actor_id", "area", "action", "record_id", "record_label", "changes")
    actor = db.get(Account, entry.actor_id)
    result["actor"] = person(actor)
    return result

