
// Dashboard page elements

const dashboardProjects =
    document.getElementById("dashboardProjects");


// Display available projects

function displayDashboardProjects(projects) {

    dashboardProjects.replaceChildren();

    if (!projects.length) {

        dashboardProjects.className = "empty-state";

        const heading = document.createElement("h3");

        heading.textContent = "No projects available";

        const description = document.createElement("p");

        description.textContent =
            "New AI projects will appear here.";

        dashboardProjects.append(
            heading,
            description
        );

        return;

    }

    dashboardProjects.className = "";

    projects.forEach(project => {

        const card = document.createElement("div");

        card.className = "profile-card";

        const title = document.createElement("h3");

        title.textContent = project.Title;

        const description = document.createElement("p");

        description.textContent =
            project.Description || "No description available.";

        const budget = document.createElement("p");

        budget.textContent = project.Budget == null

            ? "Budget: Not specified"

            : `Budget: ${Number(project.Budget).toFixed(2)}`;

        const deadline = document.createElement("p");

        deadline.textContent = project.Deadline

            ? `Deadline: ${String(project.Deadline).slice(0, 10)}`

            : "Deadline: Not specified";

        const applyButton = document.createElement("a");

        applyButton.className = "btn";

        applyButton.textContent = "Apply Now";

        applyButton.href =
            `proposal.html?projectId=${encodeURIComponent(project.ProjectID)}`;

        card.append(

            title,

            description,

            budget,

            deadline,

            applyButton

        );

        dashboardProjects.appendChild(card);

    });

}


// Load dashboard information

async function loadDashboard() {

    try {

        const response = await fetch("/api/dashboard", {

            cache: "no-store"

        });

        if (response.status === 401) {

            window.location.replace("login.html");

            return;

        }

        const result = await response.json();

        if (!response.ok || !result.success) {

            throw new Error(
                result.message || "Unable to load dashboard."
            );

        }

        // Personalized welcome message

        document.getElementById("welcomeMessage").textContent =

            `Welcome, ${result.freelancer.FirstName}! Manage your AI freelancing workspace.`;

        // Update statistics

        document.getElementById("projectCount").textContent =

            result.statistics.AvailableProjects;

        document.getElementById("proposalCount").textContent =

            result.statistics.TotalProposals;

        document.getElementById("acceptedCount").textContent =

            result.statistics.AcceptedProposals;

        // Display available projects

        displayDashboardProjects(result.projects);

    } catch (error) {

        console.error("Dashboard error:", error);

        dashboardProjects.textContent =
            "Unable to load available projects.";

        alert(error.message);

    }

}


// Load dashboard when the page opens

loadDashboard();
