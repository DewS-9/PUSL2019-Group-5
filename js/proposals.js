
// Proposal page elements

const proposalForm =
    document.getElementById("proposalForm");

const submitButton =
    proposalForm.querySelector('button[type="submit"]');

const selectedProjectId =
    new URLSearchParams(window.location.search).get("projectId");

submitButton.disabled = true;


// Load selected project

async function loadSelectedProject() {

    if (!selectedProjectId ||
        !/^[1-9]\d*$/.test(selectedProjectId)) {

        document.getElementById("projectTitle").textContent =
            "No project selected";

        document.getElementById("projectDescription").textContent =
            "Please select a project from the Find Projects page.";

        return;

    }

    try {

        const response = await fetch(
            `/api/projects/${encodeURIComponent(selectedProjectId)}`,
            { cache: "no-store" }
        );

        if (response.status === 401) {

            window.location.replace("login.html");
            return;

        }

        const result = await response.json();

        if (!response.ok || !result.success) {

            alert(result.message);
            return;

        }

        const project = result.project;

        document.getElementById("projectId").value =
            project.ProjectID;

        document.getElementById("projectTitle").textContent =
            project.Title;

        document.getElementById("projectDescription").textContent =
            project.Description || "No description available.";

        document.getElementById("projectBudget").textContent =
            project.Budget == null
                ? "Not specified"
                : Number(project.Budget).toFixed(2);

        document.getElementById("projectDeadline").textContent =
            project.Deadline
                ? String(project.Deadline).slice(0, 10)
                : "Not specified";

        if (project.AlreadyApplied) {

            submitButton.textContent = "Already Applied";

            submitButton.disabled = true;

        } else {

            submitButton.disabled = false;

        }

    } catch (error) {

        console.error("Project loading error:", error);

        alert("Unable to load selected project.");

    }

}

loadSelectedProject();


// Submit proposal

proposalForm.addEventListener("submit", async function (event) {

    event.preventDefault();

    const projectId =
        document.getElementById("projectId").value;

    const bidAmount =
        document.getElementById("bidAmount").value;

    const estimatedDays =
        document.getElementById("estimatedDays").value;

    const coverLetter =
        document.getElementById("coverLetter").value.trim();

    if (!projectId) {

        return alert("Please select a project first.");

    }

    if (!Number.isFinite(Number(bidAmount)) ||
        Number(bidAmount) < 0.01) {

        return alert("Bid amount must be greater than zero.");

    }

    if (!Number.isInteger(Number(estimatedDays)) ||
        Number(estimatedDays) < 1) {

        return alert("Delivery days must be a positive whole number.");

    }

    if (coverLetter.length < 20) {

        return alert(
            "Cover letter must contain at least 20 characters."
        );

    }

    submitButton.disabled = true;

    try {

        const response = await fetch("/api/proposals", {

            method: "POST",

            headers: {
                "Content-Type": "application/json"
            },

            body: JSON.stringify({
                projectId,
                bidAmount,
                estimatedDays,
                coverLetter
            })

        });

        if (response.status === 401) {

            window.location.replace("login.html");
            return;

        }

        const result = await response.json();

        alert(result.message);

        if (response.ok && result.success) {

            window.location.replace("projects.html");

        } else if (response.status === 409) {

            submitButton.textContent = "Already Applied";

        } else if (response.status !== 404) {

            submitButton.disabled = false;

        }

    } catch (error) {

        console.error("Proposal submission error:", error);

        alert("Unable to submit proposal.");

        submitButton.disabled = false;

    }

});


// Logout functionality

const proposalLogout = document.querySelector(
    'nav a[href="login.html"]'
);

if (proposalLogout) {

    proposalLogout.addEventListener("click", async event => {

        event.preventDefault();

        if (!confirm("Are you sure you want to log out?")) {

            return;

        }

        try {

            const response = await fetch("/api/logout", {
                method: "POST"
            });

            const result = await response.json();

            alert(result.message);

            if (response.ok && result.success) {

                window.location.replace("login.html");

            }

        } catch (error) {

            alert("Unable to log out.");

        }

    });

}
