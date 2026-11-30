from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class ProductCreate(BaseModel):
    name: str = Field(min_length=1, max_length=150)
    category: str
    price: float = Field(gt=0)
    unit: str
    aliases: Optional[list[str]] = []


class ProductUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    category: Optional[str] = None
    price: Optional[float] = Field(default=None, gt=0)
    unit: Optional[str] = None
    aliases: Optional[list[str]] = None


class ProductResponse(BaseModel):
    id: int
    name: str
    category: str
    price: float
    unit: str
    aliases: Optional[list[str]] = None

    model_config = ConfigDict(from_attributes=True)


class OrderItemCreate(BaseModel):
    product_id: int
    quantity: float = Field(gt=0)


class OrderCreate(BaseModel):
    customer_name: str = "Walk-in Customer"
    items: list[OrderItemCreate] = Field(min_length=1)


class OrderItemResponse(BaseModel):
    id: int
    product_id: Optional[int]
    product_name: str
    quantity: float
    unit: str
    unit_price: float
    subtotal: float

    model_config = ConfigDict(from_attributes=True)


class OrderResponse(BaseModel):
    id: int
    order_number: str
    customer_name: str
    total_amount: float
    status: str
    items: list[OrderItemResponse]

    model_config = ConfigDict(from_attributes=True)