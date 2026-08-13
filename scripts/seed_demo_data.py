"""
Seed realistic demo data for a client showcase or QA session.

Safe to run against a database that already has real data in it:
  - Products are matched by SKU and skipped if they already exist.
  - Customers are matched by email and skipped if they already exist.
  - Demo users are matched by email and skipped if they already exist.
  - Orders are only seeded if the database currently has none at all -
    reruns won't keep piling up fake orders. Pass --force-orders to add
    another batch anyway.

This intentionally calls crud.create_user() directly rather than going
through POST /api/auth/register or /api/users/, so it can create ADMIN/
SUPER_ADMIN demo accounts without the self-registration role cap. That's
fine here - this is a maintenance script run with direct database access,
the same trust level as someone running SQL by hand, not an HTTP client
subject to the API's authorization rules.

Usage (from the erp-backend root, with your virtualenv active and a real
DATABASE_URL in .env):
    python -m scripts.seed_demo_data
    python -m scripts.seed_demo_data --force-orders
"""
import argparse
import random
from decimal import Decimal

from app.database import SessionLocal
from app import crud
from app.models import SalesOrder, User

DEMO_PASSWORD = "DemoPass123!"

# (full_name, email, password, role) - created_by_id is set at runtime to
# whichever SUPER_ADMIN account already exists in the database.
DEMO_USERS = [
    ("Priya Admin", "admin.demo@ledgeryard.io", DEMO_PASSWORD, "ADMIN"),
    ("Sam Sales", "sales.demo@ledgeryard.io", DEMO_PASSWORD, "SALES"),
    ("Jordan Inventory", "inventory.demo@ledgeryard.io", DEMO_PASSWORD, "INVENTORY"),
]

# (sku, name, description, price, stock_quantity, min_reorder_level)
# A handful are deliberately below their reorder level so the dashboard's
# low-stock count and the Products page's stock gauge have something to
# actually show during a demo.
PRODUCTS = [
    ("WH-1001", "Heavy-Duty Pallet Wrap", "18in stretch wrap roll, 1500ft", "14.50", 42, 10),
    ("WH-1002", "Corrugated Shipping Boxes (M)", "12x12x12in double-wall box, pack of 25", "38.00", 6, 15),
    ("WH-1003", "Packing Tape - Clear", "48mm x 100m, 6-pack", "22.75", 60, 12),
    ("WH-1004", "Warehouse Pallet Jack", "5500lb capacity manual pallet jack", "289.00", 8, 3),
    ("WH-1005", "Steel Shelving Unit", "5-tier, 72in, 800lb/shelf", "165.00", 3, 5),
    ("WH-1006", "Safety Vest - Hi-Vis", "Class 2 reflective vest, size L", "12.99", 120, 20),
    ("WH-1007", "Barcode Scanner - Handheld", "USB wireless 2D scanner", "79.99", 25, 8),
    ("WH-1008", "Thermal Label Printer", "4x6in shipping label printer", "145.00", 14, 5),
    ("WH-1009", "Loading Dock Bumper", "Rubber dock bumper, 12x10x4.5in", "58.50", 18, 6),
    ("WH-1010", "Cardboard Void Fill", "Kraft paper roll, 15in x 900ft", "34.20", 2, 10),
    ("WH-1011", "Industrial Zip Ties", "24in heavy duty, pack of 100", "19.90", 90, 15),
    ("WH-1012", "Forklift Safety Cone Set", "Set of 6 traffic cones with base", "45.00", 30, 10),
    ("WH-1013", "Anti-Fatigue Floor Mat", "3x5ft rubber mat", "68.00", 22, 8),
    ("WH-1014", "Warehouse Bin - Stackable", "Plastic storage bin, 20L", "9.75", 200, 40),
    ("WH-1015", "Digital Luggage Scale", "Handheld shipping scale, 110lb", "15.40", 45, 10),
    ("WH-1016", "First Aid Kit - Industrial", "100-piece OSHA compliant kit", "32.60", 16, 6),
    ("WH-1017", "Fire Extinguisher - ABC", "5lb dry chemical extinguisher", "41.25", 4, 8),
    ("WH-1018", "Cordless Drill Kit", "18V drill/driver with 2 batteries", "129.00", 11, 4),
]

# (name, email, phone, address)
CUSTOMERS = [
    ("Acme Distribution Co.", "purchasing@acmedist.com", "+1-555-0101", "4820 Industrial Pkwy, Dallas, TX"),
    ("Blue Horizon Logistics", "orders@bluehorizonlog.com", "+1-555-0102", "1200 Freightway Blvd, Memphis, TN"),
    ("Coastal Retail Group", "supply@coastalretail.com", "+1-555-0103", "77 Harbor St, Long Beach, CA"),
    ("Summit Manufacturing", "procurement@summitmfg.com", "+1-555-0104", "500 Foundry Rd, Pittsburgh, PA"),
    ("Greenfield Grocers", "orders@greenfieldgrocers.com", "+1-555-0105", "18 Market Sq, Columbus, OH"),
    ("Northgate Hardware", "buying@northgatehw.com", "+1-555-0106", "990 Timber Ln, Portland, OR"),
    ("Sunrise Electronics", "supply.chain@sunriseelec.com", "+1-555-0107", "222 Circuit Dr, Austin, TX"),
    ("Vertex Construction Supply", "orders@vertexcs.com", "+1-555-0108", "3300 Rebar Ave, Denver, CO"),
]

ORDER_COUNT = 12
# Roughly how the seeded orders' statuses should end up distributed.
STATUS_PLAN = (
    ["COMPLETED"] * 4
    + ["APPROVED"] * 3
    + ["CANCELLED"] * 2
    + ["PENDING"] * 3
)


def seed_users(db):
    creator = db.query(User).filter(User.role == "SUPER_ADMIN").first()
    creator_id = creator.id if creator else None
    if creator is None:
        print("  (no SUPER_ADMIN found yet - demo users will show as self-registered)")

    created, skipped = 0, 0
    for full_name, email, password, role in DEMO_USERS:
        if crud.get_user_by_email(db, email):
            skipped += 1
            continue
        crud.create_user(db, full_name, email, password, role, created_by_id=creator_id)
        created += 1
    print(f"Users: {created} created, {skipped} already existed")


def seed_products(db):
    created, skipped = 0, 0
    for sku, name, description, price, stock, reorder in PRODUCTS:
        if crud.get_product_by_sku(db, sku):
            skipped += 1
            continue
        crud.create_product(
            db,
            {
                "sku": sku,
                "name": name,
                "description": description,
                "price": Decimal(price),
                "stock_quantity": stock,
                "min_reorder_level": reorder,
            },
        )
        created += 1
    print(f"Products: {created} created, {skipped} already existed")


def seed_customers(db):
    created, skipped = 0, 0
    for name, email, phone, address in CUSTOMERS:
        if crud.get_customer_by_email(db, email):
            skipped += 1
            continue
        crud.create_customer(db, {"name": name, "email": email, "phone": phone, "address": address})
        created += 1
    print(f"Customers: {created} created, {skipped} already existed")


def seed_orders(db, force: bool):
    existing_count = db.query(SalesOrder).count()
    if existing_count > 0 and not force:
        print(f"Orders: skipped - {existing_count} already exist (pass --force-orders to add more)")
        return

    products = crud.list_products(db, limit=1000)
    customers = crud.list_customers(db, limit=1000)
    if not products or not customers:
        print("Orders: skipped - need at least one product and one customer seeded first")
        return

    created = 0
    random.seed(42)  # deterministic output for repeatable demo prep
    for status in STATUS_PLAN[:ORDER_COUNT]:
        customer = random.choice(customers)
        # 1-3 line items per order, quantity capped well below stock so
        # even the deliberately-low-stock demo products don't fail here.
        chosen = random.sample(products, k=random.randint(1, min(3, len(products))))
        line_items = []
        for product in chosen:
            max_qty = max(1, min(5, product.stock_quantity))
            line_items.append({"product_id": product.id, "quantity": random.randint(1, max_qty)})

        try:
            order = crud.create_sales_order(db, customer_id=customer.id, line_items=line_items)
        except crud.InsufficientStockError:
            # Extremely unlikely given the cap above, but skip cleanly if
            # a product got depleted by an earlier seeded order.
            continue

        if status != "PENDING":
            crud.update_order_status(db, order, status)
        created += 1

    print(f"Orders: {created} created")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--force-orders",
        action="store_true",
        help="Seed another batch of demo orders even if some already exist.",
    )
    args = parser.parse_args()

    db = SessionLocal()
    try:
        print("Seeding demo data...\n")
        seed_users(db)
        seed_products(db)
        seed_customers(db)
        seed_orders(db, force=args.force_orders)
        print(f"\nDone. Demo user password (for admin.demo/sales.demo/inventory.demo): {DEMO_PASSWORD}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
