from .models import Account, Category, Product, Supplier, Unit
from sqlalchemy import func, select


def attributes(record, *fields):
    return {name: getattr(record, name) for name in ("id", "created_at", *fields)}


def account_view(account):
    return attributes(account, "username", "first_name", "last_name", "role", "active", "version")


def unit_view(unit):
    return attributes(unit, "name", "decimal_allowed")


def category_view(db, category, employee):
    statement = select(func.count(Product.id)).where(Product.category_id == category.id)
    active_count = db.scalar(statement.where(Product.active.is_(True)))
    total = active_count if employee else db.scalar(statement)
    return attributes(category, "name", "description", "active", "version") | {
        "product_count": total, "active_product_count": active_count,
    }


def supplier_view(supplier, employee=False):
    fields = ("name", "ruc")
    if not employee:
        fields += ("active", "version", "address", "contact", "phone", "email")
    return attributes(supplier, *fields)


def product_view(db, product):
    return attributes(
        product, "name", "description", "category_id", "unit_id", "active", "version",
        "stock", "stock_minimum", "price",
    ) | {
        "category": db.get(Category, product.category_id).name,
        "unit": unit_view(db.get(Unit, product.unit_id)),
        "stock_status": "sin_stock" if product.stock == 0 else "bajo" if product.stock <= product.stock_minimum else "disponible",
    }


def person(account):
    return f"{account.first_name} {account.last_name}"


def movement_view(db, movement):
    supplier = db.get(Supplier, movement.supplier_id) if movement.supplier_id else None
    actor = db.get(Account, movement.actor_id)
    return attributes(
        movement, "product_id", "product_name", "unit_name", "actor_id", "kind", "direction",
        "quantity", "stock_before", "stock_after", "reason", "note", "opening",
    ) | {"actor": person(actor), "supplier": supplier.name if supplier else None}


def audit_view(db, entry):
    return attributes(entry, "actor_id", "area", "action", "record_id", "record_label", "changes") | {
        "actor": person(db.get(Account, entry.actor_id)),
    }

