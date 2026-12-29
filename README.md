# Nexa AI — AI Research & Document Assistant

Nexa AI is a full-stack AI-powered document research assistant that allows users to upload PDF and TXT documents, organize their files, and ask questions based on their document content.

Powered by Google Gemini and MongoDB Atlas Vector Search, Nexa AI uses Retrieval-Augmented Generation (RAG) to retrieve relevant information and generate context-aware answers with source references.

**Live Application:** https://nexa-ai-1.vercel.app/

**Backend API:** https://nexa-ai-eight-kappa.vercel.app

## Features

### Authentication & User Management
- User registration and login
- Email verification
- Google OAuth authentication
- Forgot and reset password functionality
- JWT-based authentication
- Access-token refresh and refresh-token rotation
- Secure HTTP-only refresh cookies

### Document Management
- Upload PDF and TXT documents
- Cloudinary document storage
- PDF text extraction
- Document processing status tracking
- Document indexing and deletion
- User-specific document management

### AI Research & RAG
- Ask questions about uploaded documents
- Retrieval-Augmented Generation (RAG)
- Gemini-powered AI responses
- Semantic search using vector embeddings
- MongoDB Atlas Vector Search
- Document-grounded answers
- Source references for answers
- Multiple document research

### Conversations & Streaming
- Conversation history
- Persistent research conversations
- Progressive AI response streaming
- Stop ongoing generation

## Technology Stack

| Category | Technologies |
|---|---|
| Frontend | React, Vite, JavaScript |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas, Mongoose |
| AI Model | Google Gemini |
| AI SDK | @google/genai |
| Embeddings | Gemini Embedding Model |
| Vector Search | MongoDB Atlas Vector Search |
| File Storage | Cloudinary |
| Authentication | JWT, Passport.js, Google OAuth |
| Email | Nodemailer |
| Validation | Zod |
| Security | Helmet, CORS, express-rate-limit |
| Deployment | Vercel |

## Architecture


             React + Vite
                  |
                  | HTTPS API
                  |
             Express.js
                  |
        +---------+----------+
        |         |          |
        v         v          v
     MongoDB   Cloudinary   Gemini
     Atlas     Documents    AI API
        |
        v
   Vector Search
        |
        v
  Relevant Document
       Chunks
        |
        v
  Gemini AI Response
        |
        v
  Answer + Sources
```

## How It Works

1. Users register or sign in to their accounts.
2. They upload PDF or TXT documents.
3. Documents are stored in Cloudinary, while metadata is saved in MongoDB.
4. The backend extracts document text.
5. Extracted text is divided into smaller chunks.
6. Gemini generates embeddings for the document chunks.
7. Embeddings and document metadata are stored for vector retrieval.
8. Users submit questions about their selected documents.
9. MongoDB Atlas Vector Search retrieves relevant document chunks.
10. Gemini generates an answer using the retrieved context.
11. The application displays the answer with source references.

## Project Structure

```text
nexa-ai/
│
├── client/
│   ├── src/
│   ├── public/
│   ├── package.json
│   └── vite.config.js
│
├── server/
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── package.json
│   └── server.js
│
└── README.md
```

*The folder structure above represents the main application organization.*

## API Organization

| Route | Purpose |
|---|---|
| `/api/health` | Backend health check |
| `/api/auth` | Authentication and account management |
| `/api/user` | User documents and AI research |
| `/api/admin` | Administrative functionality |

## Local Development

### Prerequisites

- Node.js
- npm
- MongoDB Atlas
- Cloudinary account
- Google Gemini API key
- Google OAuth credentials
- Email provider credentials

### Installation

Clone your GitHub repository and open the project folder.

Install backend dependencies:

```bash
cd server
npm install
```

Install frontend dependencies:

```bash
cd ../client
npm install
```

### Environment Configuration

Configure the required environment variables in the server and client environment files.

Backend configuration includes:

```env
PORT=5000
NODE_ENV=development
MONGO_URI=
CLIENT_ORIGIN=http://localhost:5173

ACCESS_TOKEN_SECRET=
REFRESH_TOKEN_SECRET=

GEMINI_API_KEY=
GEMINI_MODEL=

CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

Also configure the required Google OAuth, email, embedding-model, and other application settings using the variable names expected by the source code.

Keep all real credentials and `.env` files private. Never commit API keys, database credentials, or authentication secrets to GitHub.

### Run the Backend

```bash
cd server
npm run dev
```

### Run the Frontend

Open a second terminal:

```bash
cd client
npm run dev
```

Open the local frontend URL provided by Vite.

## Deployment

Nexa AI is deployed using Vercel.

- **Frontend:** https://nexa-ai-1.vercel.app/
- **Backend:** https://nexa-ai-eight-kappa.vercel.app

Configure production environment variables and the frontend origin in the respective Vercel project settings.

## Project Overview

Nexa AI combines modern full-stack web development with AI-powered document intelligence. It demonstrates authentication, document processing, cloud storage, vector embeddings, semantic retrieval, RAG, conversational AI, streaming responses, and production deployment.

**Built with React, Node.js, Express, MongoDB Atlas, Cloudinary, and Google Gemini.**