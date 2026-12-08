
# AI Freelancing Platform

## PUSL2019 - Information Management and Retrieval

### Member 2 - Freelancer Module

## Project Overview

The AI Freelancing Platform allows freelancers to manage
their professional profiles, advertise AI-related skills
and services, discover available projects and submit
project proposals.

The freelancer module connects to Microsoft SQL Server
through a Node.js and Express backend.

## Technologies Used

- HTML5
- CSS3
- JavaScript
- Node.js
- Express.js
- Microsoft SQL Server
- SQL Server Management Studio (SSMS)
- Git and GitHub

## Implemented Functionalities

- Freelancer registration
- Login and logout
- Password hashing
- Session-based authentication
- Freelancer profile management
- AI skill management
- AI service management
- Project searching and filtering
- Proposal submission
- Duplicate proposal prevention
- Proposal status tracking
- Dynamic freelancer dashboard

## Database Requirements

Database name: AI_Freelancing_Platform

The application uses the original database structure
provided by Member 1.

Additional SQL files:

- Member2_Freelancer.sql
  Contains the PasswordHash column modification and
  AI category, skill and service sample data.

- Member2_Queries.sql
  Contains database verification queries.

## Installation and Setup

### 1. Install Required Software

- Node.js
- Microsoft SQL Server
- SQL Server Management Studio

### 2. Database Setup

On a fresh database, execute Member 1's original
IMR.sql file first.

Next, execute Member2_Freelancer.sql.

Member2_Queries.sql can be executed to verify
the database structure and records.

Do not recreate an existing working database.

### 3. Install Dependencies

Open a terminal inside the project folder and run:

    npm install

For Windows PowerShell, if npm is restricted, use:

    npm.cmd install

### 4. Configure Environment Variables

Create a .env file using .env.example as a template.

Required variables:

    DB_SERVER=127.0.0.1
    DB_PORT=1433
    DB_NAME=AI_Freelancing_Platform
    DB_USER=your_database_username
    DB_PASSWORD=your_database_password
    PORT=3000
    SESSION_SECRET=your_session_secret

Replace the placeholders with your local SQL Server
configuration and a strong random session secret.

SQL Server must allow TCP/IP connections and the
configured database user must have appropriate permissions.

Never upload the actual .env file to GitHub.

### 5. Test Database Connection

Run:

    node testdb.js

Expected output:

    DATABASE CONNECTION SUCCESSFUL!

### 6. Start the Application

Run:

    node server.js

Open the following URL in a web browser:

    http://127.0.0.1:3000/login.html

New freelancers can create an account at:

    http://127.0.0.1:3000/register.html

## Main Project Files

- server.js - Main backend and freelancer APIs
- db.js - SQL Server database connection
- testdb.js - Database connectivity test
- dashboard-api.js - Dashboard information
- projects-api.js - Project search and filtering
- proposals-api.js - Proposal submission
- my-proposals-api.js - Proposal tracking
- css/ - Website styling
- js/ - Frontend JavaScript
- HTML files - Freelancer interfaces
- package.json - Project dependencies
- .env.example - Environment configuration template
- .gitignore - Excluded private and generated files

## Security

- Password hashing using bcrypt
- Parameterized SQL queries
- Session-based authentication
- Protected freelancer pages and APIs
- Environment variables for database credentials
- Input validation
- Freelancer-specific data access

The application is configured for local development
and is not intended for production deployment.

## Integration Status

The freelancer module has been developed and tested
locally.

Integration with the client, assignment, payment and
administration modules requires further group testing.

## Academic Project

Developed as part of the PUSL2019 Information
Management and Retrieval group coursework.
