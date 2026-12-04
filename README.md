# LeadFlow CRM – Client Lead Management System

A full-stack Client Lead Management System built using React.js, Node.js, Express.js and MongoDB. LeadFlow CRM helps businesses collect, organize, track and manage customer enquiries through an interactive dashboard.

---

## 🌐 Live Demo

**Live Website:** [Visit LeadFlow CRM](YOUR_RENDER_LIVE_URL)

**GitHub Repository:** [View Source Code](YOUR_GITHUB_REPOSITORY_URL)

---

## 📸 Screenshots

### 1. Dashboard

<!-- Add your dashboard screenshot here -->

![LeadFlow CRM Dashboard](screenshots/dashboard.png)

### 2. Lead Management

<!-- Add your lead management screenshot here -->

![Lead Management](screenshots/lead-management.png)

### 3. Analytics and Reports

<!-- Add your analytics screenshot here -->

![Analytics Dashboard](screenshots/analytics.png)

### 4. Kanban Lead Pipeline

<!-- Add your Kanban screenshot here -->

![Kanban Board](screenshots/kanban.png)

### 5. Follow-up Planner

<!-- Add your follow-up calendar screenshot here -->

![Follow-up Planner](screenshots/followup-planner.png)

### 6. Admin Settings

<!-- Add your admin settings screenshot here -->

![Admin Settings](screenshots/admin-settings.png)

> **Note:** Create a `screenshots` folder in the project root and place your actual screenshots inside it using the filenames shown above.

---

## 🔐 Reviewer Demo Account

A dedicated demo administrator account is provided for internship reviewers to access and test the application.

| Details | Information |
|---|---|
| Account Type | Demo Administrator |
| Email | YOUR_DEMO_ADMIN_EMAIL |
| Password | YOUR_DEMO_ADMIN_PASSWORD |

### Reviewer Instructions

1. Open the live website.
2. Sign in using the demo credentials.
3. Explore the dashboard and available features.
4. Add, update and delete sample leads.
5. Test analytics, follow-ups, notifications and the Kanban board.

**Note:** The demo account has administrative permissions and shares the existing CRM lead database. Please use sample data only and avoid entering real customer information.

---

## 📩 Website Contact Form Integration

LeadFlow CRM includes an example website contact form located at:

`website-form-example/contact.html`

This demonstrates how a website can send customer enquiries directly to the CRM backend.

### Contact Form Workflow

1. A visitor opens the website contact form.
2. The visitor enters their name, email, phone number and enquiry.
3. The form submits the information to the CRM API.
4. The backend validates and stores the enquiry in MongoDB.
5. The new lead appears in the CRM dashboard.
6. The administrator can manage the lead and schedule follow-ups.

This integration allows businesses to collect website enquiries and manage them from a centralized CRM dashboard.

---

## ✨ Features

### 1. Dashboard Analytics
- Total leads overview.
- New, contacted and converted lead statistics.
- Daily lead activity chart.
- Monthly performance analysis.
- Conversion rate tracking.
- Lead source breakdown.

### 2. Lead Management
- Add new leads.
- View all customer enquiries.
- Edit lead information.
- Delete leads.
- Search and filter leads.
- Update lead statuses.
- View individual lead details.

### 3. Lead Status Tracking
Manage leads through three stages:
- New
- Contacted
- Converted

### 4. Lead Details and Notes
- View complete lead information.
- Add notes to individual leads.
- Maintain customer interaction history.
- Delete notes.

### 5. Follow-up Planner
- Schedule customer follow-ups.
- Select follow-up dates.
- View follow-ups in a calendar.
- Mark follow-ups as completed.
- Undo completed follow-ups.
- Identify overdue follow-ups.

### 6. Notification Center
- New lead notifications.
- Overdue follow-up notifications.
- Unread notification count.
- Mark notifications as read.
- Open related leads directly.

### 7. Kanban Lead Pipeline
- Visualize leads in a Kanban board.
- Drag and drop leads between stages.
- Update lead statuses.
- View lead counts for each stage.

### 8. Lead Source Analysis
- Analyze lead generation sources.
- Compare lead sources.
- Track new, contacted and converted leads.
- View source-wise conversion rates.

### 9. CSV Export
- Export lead records.
- Download lead information in CSV format.
- Use exported data for reporting and analysis.

### 10. Admin Profile and Settings
- View administrator profile.
- Update administrator name.
- Change account password.
- Secure login using JWT authentication.

---

## 🛠️ Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React.js, Vite, CSS |
| Backend | Node.js, Express.js |
| Database | MongoDB Atlas |
| ODM | Mongoose |
| Authentication | JWT, bcryptjs |
| Security | Helmet, CORS, Rate Limiting |
| Charts | Chart.js |
| Deployment | Render |
| Version Control | Git, GitHub |

---

## 📁 Project Structure

```text
mini-crm/
│
├── client/
│   ├── public/
│   │   └── favicon.svg
│   │
│   └── src/
│       ├── api.js
│       ├── App.jsx
│       ├── Dashboard.jsx
│       ├── LeadDetail.jsx
│       ├── KanbanBoard.jsx
│       ├── AdminSettings.jsx
│       ├── main.jsx
│       └── styles.css
│
├── server/
│   ├── middleware/
│   │   └── auth.js
│   │
│   ├── models/
│   │   ├── Lead.js
│   │   └── User.js
│   │
│   ├── routes/
│   │   ├── auth.js
│   │   └── leads.js
│   │
│   ├── index.js
│   └── .env.example
│
├── website-form-example/
│   └── contact.html
│
├── screenshots/
│   ├── dashboard.png
│   ├── lead-management.png
│   ├── analytics.png
│   ├── kanban.png
│   ├── followup-planner.png
│   └── admin-settings.png
│
├── package.json
├── README.md
└── .gitignore
```

---

## ⚙️ Installation and Setup

### Prerequisites

- Node.js
- npm
- MongoDB Atlas account
- Git

### 1. Clone the Repository

```bash
git clone YOUR_GITHUB_REPOSITORY_URL
```

### 2. Navigate to the Project

```bash
cd mini-crm
```

### 3. Install Dependencies

```bash
npm run install:all
```

### 4. Configure Environment Variables

Create a `.env` file inside the `server` directory.

```env
PORT=5000

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=your_long_random_secret

ADMIN_NAME=Admin
ADMIN_EMAIL=your_admin_email
ADMIN_PASSWORD=your_admin_password

DEMO_ADMIN_NAME=Reviewer Demo
DEMO_ADMIN_EMAIL=your_demo_email
DEMO_ADMIN_PASSWORD=your_demo_password

PUBLIC_FORM_ORIGINS=your_allowed_contact_form_origin
```

Replace the example values with your own configuration.

**Important:** Never upload your `.env` file, database credentials, JWT secret or private passwords to GitHub.

The application automatically creates configured administrator accounts if they do not already exist.

### 5. Start the Backend

```bash
npm run dev:server
```

### 6. Start the Frontend

Open another terminal:

```bash
npm run dev:client
```

### 7. Open the Application

```text
http://localhost:5173
```

---

## 🚀 Deployment

The application is deployed using Render, with MongoDB Atlas as the database.

### Build Command

```bash
npm run install:all && npm run build
```

### Start Command

```bash
npm start
```

### Environment Variables

Configure the following variables in Render:

- `MONGO_URI`
- `JWT_SECRET`
- `ADMIN_NAME`
- `ADMIN_EMAIL`
- `ADMIN_PASSWORD`
- `DEMO_ADMIN_NAME`
- `DEMO_ADMIN_EMAIL`
- `DEMO_ADMIN_PASSWORD`
- `PUBLIC_FORM_ORIGINS` (when required)

---

## 🔒 Security Features

- JWT-based authentication.
- Password hashing using bcrypt.
- Protected administrator routes.
- Login rate limiting.
- Helmet security middleware.
- CORS configuration.
- Environment-based secret management.
- Input validation and error handling.

---

## 🎯 Project Objective

The objective of LeadFlow CRM is to simplify customer enquiry management by providing a centralized platform for collecting, organizing, tracking and analyzing leads.

This project demonstrates practical full-stack development skills, including frontend development, REST API integration, database management, authentication, application security, data visualization and cloud deployment.

---

## 👨‍💻 Developer

**Name:** Karthikeyan M

**GitHub Profile:** [Visit My GitHub](https://github.com/karthimuru3528)

**Project:** LeadFlow CRM – Client Lead Management System

**Internship:** Future Interns – Full Stack Development Task

---

## 📌 Future Improvements

- Email notifications for new leads and scheduled follow-ups.
- Role-based access for multiple administrators.
- Advanced reporting and PDF export.
- Automated follow-up reminders.
- Improved demo data isolation.

---

⭐ If you find this project useful, consider giving the repository a star!