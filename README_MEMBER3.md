# Member 3 handover checklist

## Before coding/integration
- Confirm the final schema and database name with Member 1.
- Confirm the session object and ClientID mapping with the authentication owner.
- Confirm Member 4 trigger behaviour for accepting proposals and creating assignments.
- Confirm Member 2 writes proposals using `Pending`, `Accepted`, `Rejected`, `Withdrawn` statuses.
- Confirm Member 5 reporting views and procedures have been installed.

## Run locally
1. Install Node.js 18 or newer.
2. Run `npm install` in this folder.
3. Copy `.env.example` to `.env` and enter SQL Server credentials.
4. Run the database scripts in the order documented in `database/README.md`.
5. Run `npm run check`.
6. Run `npm start` and open `http://localhost:3000`.

## Core demonstration path
1. Sign in as a client through the group's login system.
2. Open the client dashboard.
3. Create a project and attach skills/requirements.
4. Open the project details page.
5. Use **Find skill-matched freelancers** to demonstrate Member 5's matching stored procedure.
6. Review proposals submitted by Member 2's freelancer workflow.
7. Accept one proposal and verify that exactly one assignment exists.
8. Open **Reports** to demonstrate the Member 5 client summary view, payment summary view and project-report stored procedure.

## Evidence to capture
- Client dashboard.
- Client profile.
- Project creation form and saved project details.
- Selected AI skills and project requirements.
- Proposal list and decision result.
- Freelancer skill matching page.
- Client report summary and project report.
- Payment summary (after sample payment rows exist).
- Relevant SQL/database results.

## Do not commit
- `.env`
- SQL Server passwords
- Real session secrets
