
from fastapi import FastAPI, HTTPException, Depends
from fastapi.middleware.cors import CORSMiddleware

from sqlalchemy.orm import Session
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy import text

from pydantic import BaseModel
from gtts import gTTS

from io import BytesIO
import base64
import uuid

from database import engine, Base, get_db
from models import Product, Order, OrderItem
from schemas import (
    ProductCreate,
    ProductUpdate,
    ProductResponse,
    OrderCreate,
    OrderResponse,
)


# ==========================================
# DATABASE TABLE CREATION
# ==========================================

Base.metadata.create_all(bind=engine)


# ==========================================
# CREATE BHARATT APPLICATION
# ==========================================

app = FastAPI(
    title="BHARATT API",
    description="Voice-first assistant for Kirana stores",
    version="1.0.0",
)


# ==========================================
# CORS CONFIGURATION
# ==========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
        "http://127.0.0.1:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ==========================================
# SPEECH REQUEST MODEL
# ==========================================

class SpeechRequest(BaseModel):
    text: str
    language_code: str


# ==========================================
# HOME API
# ==========================================

@app.get("/")
def home():
    return {
        "message": "Welcome to BHARATT",
        "application": "BHARATT",
        "status": "Running",
    }


# ==========================================
# BACKEND HEALTH CHECK
# ==========================================

@app.get("/api/health")
def health_check():
    return {
        "status": "success",
        "message": "BHARATT backend is running",
    }


# ==========================================
# DATABASE HEALTH CHECK
# ==========================================

@app.get("/api/db-health")
def database_health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))

        return {
            "status": "success",
            "message": "MySQL database connected successfully",
            "database": "bharatt_db",
        }

    except SQLAlchemyError:
        raise HTTPException(
            status_code=503,
            detail="Database connection failed",
        )


# ==========================================
# TEXT TO SPEECH
# ==========================================

@app.post("/api/speak")
def generate_speech(request: SpeechRequest):

    language_codes = {
        "en-IN": "en",
        "te-IN": "te",
        "hi-IN": "hi",
        "ta-IN": "ta",
        "kn-IN": "kn",
        "ml-IN": "ml",
        "bn-IN": "bn",
        "gu-IN": "gu",
        "mr-IN": "mr",
        "pa-IN": "pa",
        "od-IN": "or",
    }

    if request.language_code not in language_codes:
        raise HTTPException(
            status_code=400,
            detail="Unsupported language",
        )

    if not request.text.strip():
        raise HTTPException(
            status_code=400,
            detail="Text cannot be empty",
        )

    try:
        audio_buffer = BytesIO()

        tts = gTTS(
            text=request.text,
            lang=language_codes[request.language_code],
        )

        tts.write_to_fp(audio_buffer)

        audio_buffer.seek(0)

        audio_base64 = base64.b64encode(
            audio_buffer.read()
        ).decode("utf-8")

        return {
            "status": "success",
            "audio_base64": audio_base64,
            "audio_format": "mp3",
        }

    except Exception as error:
        raise HTTPException(
            status_code=502,
            detail=f"Speech generation failed: {str(error)}",
        )


# ==========================================
# PRODUCT APIs
# ==========================================

# Add product
@app.post(
    "/api/products",
    response_model=ProductResponse,
)
def create_product(
    product: ProductCreate,
    db: Session = Depends(get_db),
):

    new_product = Product(
        name=product.name,
        category=product.category,
        price=product.price,
        unit=product.unit,
        aliases=product.aliases or [],
    )

    try:
        db.add(new_product)
        db.commit()
        db.refresh(new_product)

        return new_product

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create product",
        )


# Get all products
@app.get(
    "/api/products",
    response_model=list[ProductResponse],
)
def get_products(db: Session = Depends(get_db)):

    return (
        db.query(Product)
        .order_by(Product.id)
        .all()
    )


# Get product by ID
@app.get(
    "/api/products/{product_id}",
    response_model=ProductResponse,
)
def get_product(
    product_id: int,
    db: Session = Depends(get_db),
):

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    return product


# Update product
@app.put(
    "/api/products/{product_id}",
    response_model=ProductResponse,
)
def update_product(
    product_id: int,
    product_data: ProductUpdate,
    db: Session = Depends(get_db),
):

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    updates = product_data.model_dump(exclude_unset=True)

    for key, value in updates.items():
        setattr(product, key, value)

    try:
        db.commit()
        db.refresh(product)

        return product

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to update product",
        )


# Delete product
@app.delete("/api/products/{product_id}")
def delete_product(
    product_id: int,
    db: Session = Depends(get_db),
):

    product = db.query(Product).filter(
        Product.id == product_id
    ).first()

    if not product:
        raise HTTPException(
            status_code=404,
            detail="Product not found",
        )

    try:
        db.delete(product)
        db.commit()

        return {
            "status": "success",
            "message": "Product deleted successfully",
        }

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to delete product",
        )


# ==========================================
# ORDER APIs
# ==========================================

# Create order
@app.post(
    "/api/orders",
    response_model=OrderResponse,
)
def create_order(
    order_data: OrderCreate,
    db: Session = Depends(get_db),
):

    order_items = []
    total_amount = 0

    for item in order_data.items:

        product = db.query(Product).filter(
            Product.id == item.product_id
        ).first()

        if not product:
            raise HTTPException(
                status_code=404,
                detail=f"Product ID {item.product_id} not found",
            )

        subtotal = round(
            product.price * item.quantity,
            2,
        )

        total_amount += subtotal

        order_items.append(
            OrderItem(
                product_id=product.id,
                product_name=product.name,
                quantity=item.quantity,
                unit=product.unit,
                unit_price=product.price,
                subtotal=subtotal,
            )
        )

    new_order = Order(
        order_number=f"ORD-{uuid.uuid4().hex[:8].upper()}",
        customer_name=order_data.customer_name,
        total_amount=round(total_amount, 2),
        status="Completed",
        items=order_items,
    )

    try:
        db.add(new_order)
        db.commit()
        db.refresh(new_order)

        return new_order

    except SQLAlchemyError:
        db.rollback()
        raise HTTPException(
            status_code=500,
            detail="Unable to create order",
        )


# Get all orders
@app.get(
    "/api/orders",
    response_model=list[OrderResponse],
)
def get_orders(db: Session = Depends(get_db)):

    return (
        db.query(Order)
        .order_by(Order.created_at.desc())
        .all()
    )


# Get order by ID
@app.get(
    "/api/orders/{order_id}",
    response_model=OrderResponse,
)
def get_order(
    order_id: int,
    db: Session = Depends(get_db),
):

    order = db.query(Order).filter(
        Order.id == order_id
    ).first()

    if not order:
        raise HTTPException(
            status_code=404,
            detail="Order not found",
        )

    return order
