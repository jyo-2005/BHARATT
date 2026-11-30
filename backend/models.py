from sqlalchemy import (
    Column,
    Integer,
    String,
    Float,
    DateTime,
    ForeignKey,
    JSON,
)
from sqlalchemy.orm import relationship
from sqlalchemy.sql import func

from database import Base


class Product(Base):
    __tablename__ = "products"

    id = Column(Integer, primary_key=True, index=True)

    name = Column(String(150), nullable=False, index=True)

    category = Column(String(100), nullable=False)

    price = Column(Float, nullable=False)

    unit = Column(String(20), nullable=False)

    aliases = Column(JSON, nullable=True)

    created_at = Column(
        DateTime,
        server_default=func.now(),
    )


class Order(Base):
    __tablename__ = "orders"

    id = Column(Integer, primary_key=True, index=True)

    order_number = Column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )

    customer_name = Column(
        String(150),
        nullable=False,
    )

    total_amount = Column(Float, nullable=False)

    status = Column(
        String(50),
        default="Completed",
        nullable=False,
    )

    created_at = Column(
        DateTime,
        server_default=func.now(),
    )

    items = relationship(
        "OrderItem",
        back_populates="order",
        cascade="all, delete-orphan",
    )


class OrderItem(Base):
    __tablename__ = "order_items"

    id = Column(Integer, primary_key=True, index=True)

    order_id = Column(
        Integer,
        ForeignKey("orders.id", ondelete="CASCADE"),
        nullable=False,
    )

    product_id = Column(
        Integer,
        ForeignKey("products.id", ondelete="SET NULL"),
        nullable=True,
    )

    product_name = Column(String(150), nullable=False)

    quantity = Column(Float, nullable=False)

    unit = Column(String(20), nullable=False)

    unit_price = Column(Float, nullable=False)

    subtotal = Column(Float, nullable=False)

    order = relationship(
        "Order",
        back_populates="items",
    )