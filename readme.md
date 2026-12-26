# Employee Review System

A full-stack web application for managing employee performance reviews, peer reviewer assignments, ratings, and role-based admin controls.

- **Live Demo:** https://employee-review-system-v9ou.onrender.com

![Employee Review System Screenshot](https://user-images.githubusercontent.com/88258115/210209869-7b0c32b4-1641-4bd0-ae8a-878058267a2a.png)

## Features

### Authentication & Security
- User sign-up, sign-in, and sign-out using Passport Local Strategy
- Passwords hashed with `bcryptjs` (cost factor 10)
- Persistent sessions in MongoDB (`connect-mongo`) with `httpOnly` and `sameSite: "lax"` cookies
- Role-based authorization (`checkAdmin`) and ownership checks across user, review, and admin endpoints
- CSRF-safe `POST` forms for all state-changing actions
- Explicit field allowlists (prevents mass assignment) and duplicate-review / self-review protection
- Environment-based configuration via `dotenv`
- Clean 404 and 500 error pages

### Employee Workspace
- Dashboard summary cards (Pending Reviews, Reviews Submitted, Feedback Received)
- **Employees to be Reviewed** queue with quick actions to write feedback or remove an entry
- Write and edit reviews with **1–5 star ratings** and optional **review cycles** (e.g., `Q4 2026`, `Annual 2026`)
- Delete own submitted reviews
- **Received Feedback** section so employees can view reviews shared about them
- Account settings page supporting name/email edits without forcing a password change

### Admin Workspace
- Search employees by name/email and filter by role (`All`, `Admins`, `Employees`)
- Add employees to the review queue (with duplicate protection)
- Assign peer reviewers by email (with email autocomplete)
- Promote employees to admins or revoke admin privileges (prevents self-demotion)
- Delete employees (with cascading cleanup of associated review records and references)
- Edit employee profiles and manage/delete any review

## Tech Stack

- **Backend:** Node.js, Express
- **Database:** MongoDB, Mongoose
- **Authentication & Security:** Passport (`passport-local`), `bcryptjs`, `express-session`, `connect-mongo`, `dotenv`
- **Views & Styling:** EJS, `express-ejs-layouts`, custom responsive CSS
- **Notifications:** `connect-flash`, Noty
- **Dev Server:** Nodemon

## Project Structure

```text
employee-review-system/
├── assets/
│   └── css/layout.css             # Responsive UI stylesheet & design tokens
├── config/
│   ├── middleware.js              # Flash message middleware
│   ├── mongoose.js                # MongoDB connection setup
│   └── passport-local-strategy.js # Auth, bcrypt verification & RBAC middleware
├── controllers/
│   ├── admin_controller.js        # Review queue, roles & employee deletion
│   ├── home_controller.js         # Landing page handler
│   ├── review_controller.js       # Review CRUD & reviewer assignment
│   └── users_controller.js        # Auth, dashboard filtering & profile updates
├── models/
│   ├── review.js                  # Review schema (feedback, rating, cycle)
│   └── user.js                    # User schema
├── routes/
│   ├── index.js                   # Root router
│   ├── admin.js                   # Admin POST routes
│   ├── review.js                  # Review routes
│   └── user.js                    # User & auth routes
├── scripts/
│   └── seed_admin.js              # CLI script to create/promote an admin user
├── views/                         # EJS templates & partials
├── .env.example                   # Environment variable template
├── index.js                       # Express app entrypoint
└── package.json
```

## Getting Started (Local Development)

### Prerequisites
- [Node.js](https://nodejs.org/)
- [MongoDB](https://www.mongodb.com/) running locally on `mongodb://localhost:27017`

### Installation & Run

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   ```bash
   cp .env.example .env
   ```
   Set a strong `SESSION_SECRET` in `.env` and adjust `MONGODB_URL` / `PORT` as needed.

3. **Ensure MongoDB is running**
   ```bash
   # On macOS with Homebrew
   brew services start mongodb/brew/mongodb-community
   ```

4. **Start the server**
   ```bash
   # Development (auto-reload with nodemon)
   npm run dev

   # Production
   npm start
   ```

5. **Open in your browser**
   ```text
   http://localhost:10000
   ```

### Create or Promote an Admin User
Run the seed script to create a new admin or promote an existing account:
```bash
# Promote an existing user
npm run seed:admin -- admin@example.com

# Or create a new admin user
npm run seed:admin -- admin@example.com "strong-password" "Admin Name"
```

## Routes Overview

| Method | Path | Description | Access |
| ------ | ---- | ----------- | ------ |
| `GET` | `/` | Landing page | Public |
| `GET` | `/user` | Dashboard (supports `?q=` and `?role=` for admins) | Authenticated |
| `GET` | `/user/sign-up` | Sign-up page | Public |
| `GET` | `/user/sign-in` | Sign-in page | Public |
| `POST` | `/user/create` | Register a new user | Public |
| `POST` | `/user/create-session` | Authenticate & create session | Public |
| `GET` | `/user/sign-out` | Destroy session & sign out | Authenticated |
| `GET` | `/user/update/:id` | Edit profile page | Self or Admin |
| `POST` | `/user/update-user/:id` | Update profile (optional password change) | Self or Admin |
| `POST` | `/admin/addtoreview/:id` | Add employee to review queue | Admin |
| `POST` | `/admin/remove/:id` | Remove employee from own review queue | Authenticated |
| `POST` | `/admin/add/:id` | Promote employee to admin | Admin |
| `POST` | `/admin/delete/:id` | Revoke admin role | Admin |
| `POST` | `/admin/delete-user/:id` | Delete employee and clean up reviews | Admin |
| `GET` | `/review/:id` | Write review form | Authenticated |
| `POST` | `/review/add` | Submit a new review (rating, cycle, feedback) | Authenticated |
| `POST` | `/review/reviewer` | Assign a reviewer by email | Admin |
| `GET` | `/review/update/:id` | Edit review form | Author or Admin |
| `POST` | `/review/update-review/:id` | Save updated review | Author or Admin |
| `POST` | `/review/delete/:id` | Delete review | Author or Admin |

> **Security Note:** If deploying from a repository whose git history previously contained MongoDB Atlas credentials, rotate those database credentials immediately.
