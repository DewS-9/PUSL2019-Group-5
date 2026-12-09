# AI Projects & Services Freelancing Platform — Browser Prototype

This is a **static, browser-only prototype** combining the Member 2 freelancer workflow and Member 3 client/project workflow.

## Run it without a server or database

1. Extract the ZIP folder.
2. Open `index.html` in a modern browser (Chrome, Edge or Firefox).
3. Choose **Freelancer** or **Client**.
4. Register a new demonstration account, or use one of the demo accounts below.

No VS Code, Bash, Node.js, npm, Express or SQL Server is required to view and use this prototype.

## Demo accounts

| Role | Email | Password |
|---|---|---|
| Client | `client@demo.test` | `Demo1234` |
| Freelancer | `freelancer@demo.test` | `Demo1234` |

The demo includes sample client projects. The freelancer can browse the projects and submit proposals. The client can review proposals, accept/reject them, and create a demonstration assignment. You can also register new client and freelancer accounts.

## Included features

### Freelancer (Member 2)
- Freelancer registration and login
- Freelancer dashboard
- Browse and search open projects
- Filter projects by AI skill
- Submit a proposal with bid, duration and cover letter
- View proposal statuses
- Edit profile, skills and services

### Client (Member 3)
- Client registration and login
- Client dashboard and profile
- Create and edit AI projects
- Select required AI skills
- Add project requirements
- Manage and close projects
- Review, accept and reject proposals
- Find freelancers by matching skills
- View a simple project report

## How the prototype stores information

The website uses the browser's `localStorage`. Registration, projects, skills, proposals and assignments are stored locally in the browser profile that opened the site. It is suitable for a coursework demonstration on one computer/browser and does not need a database.

**Important limitations:** This is not a production authentication system. Passwords are stored in the browser's local storage for demonstration only. Data is not synchronised between different people's devices or browsers. Do not use real passwords, payment information or personal/sensitive data. A public static deployment (for example, GitHub Pages) lets people open the prototype through a link, but each visitor still has their own separate local data.

## Reset the demonstration data

The app seeds two demo accounts and sample projects on first use. To reset the prototype, open the browser's developer tools for this page and run:

```js
localStorage.removeItem('aifp_prototype_data_v1');
localStorage.removeItem('aifp_prototype_session_v1');
location.reload();
```

## Files

- `index.html` — single application entry point
- `css/style.css` — interface styling
- `js/app.js` — routing, local authentication, client/freelancer features and local data storage

There are no runtime dependencies or external API calls. The Google Fonts import is optional; the browser falls back to system fonts when offline.
