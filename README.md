
# BHARATT – Every Voice Deserves to Be Understood

BHARATT is a voice-first assistant designed to simplify daily operations for Indian Kirana stores.

## Features

- Voice-based customer order entry
- Support for English, Telugu, Hindi, Tamil, Kannada and Malayalam
- Product management
- Automatic bill generation
- Multilingual text-to-speech
- Order history and recent orders
- MySQL database integration

## Technology Stack

### Frontend
- React
- Vite
- JavaScript
- CSS

### Backend
- Python
- FastAPI
- SQLAlchemy
- MySQL
- gTTS

## Project Structure

```text
BHARATT/
├── frontend/
├── backend/
├── docker-compose.yml
├── .gitignore
└── README.md
```

## Run Using Docker

Make sure Docker Desktop is installed and running.

From the project root, execute:

```bash
docker compose up --build
```

Open the application:

- Frontend: http://localhost:3000
- Backend: http://localhost:8000
- API Documentation: http://localhost:8000/docs
- Database Health: http://localhost:8000/api/db-health

Docker Compose starts the frontend, backend and MySQL database.

## Environment Variables

Docker Compose provides default development database credentials.

For custom Docker database credentials, create a `.env` file in the project root with:

```env
MYSQL_ROOT_PASSWORD=your_root_password
DB_USER=bharatt_user
DB_PASSWORD=your_database_password
DB_NAME=bharatt_db
```

For local backend execution, refer to `backend/.env.example`.

Never upload actual passwords or secrets to GitHub.

## Run Locally

### Backend

```bash
cd backend
pip install -r requirements.txt
uvicorn main:app --reload
```

### Frontend

```bash
cd frontend
npm install
npm run dev
```

## Voice Services

BHARATT uses gTTS for speech generation. Internet access is required for this service.

## Database

MySQL 8 is used to store product and order information.

## Project Goal

To reduce manual workload for Kirana shopkeepers through accessible voice-first technology.
