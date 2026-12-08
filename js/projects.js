
const projectSearchButton =
    document.getElementById("searchButton");

const projectList =
    document.getElementById("projectsList");

const projectSkillFilter =
    document.getElementById("skillFilter");


// Display projects

function displayProjects(projects) {

    projectList.replaceChildren();

    if (projects.length === 0) {

        projectList.className = "empty-state";

        const heading = document.createElement("h3");

        heading.textContent = "No matching projects";

        const description = document.createElement("p");

        description.textContent =
            "Try changing your search filters.";

        projectList.append(heading, description);

        return;

    }

    projectList.className = "";

    projects.forEach(project => {

        const card = document.createElement("div");

        card.className = "profile-card";
        card.style.marginBottom = "20px";

        const title = document.createElement("h2");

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

        const skills = document.createElement("p");

        skills.textContent =
            `Required Skills: ${project.RequiredSkills || "Not specified"}`;

        const status = document.createElement("p");

        status.textContent =
            `Status: ${project.ProjectStatus}`;

        const proposals = document.createElement("p");

        proposals.textContent =
            `Proposals: ${project.ProposalCount ?? 0}`;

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
            skills,
            status,
            proposals,
            applyButton
        );

        projectList.append(card);

    });

}


// Load and search projects

async function loadAvailableProjects() {

    const keyword =
        document.getElementById("searchProject").value.trim();

    const skill = projectSkillFilter.value;

    const minBudget =
        document.getElementById("minBudget").value;

    const maxBudget =
        document.getElementById("maxBudget").value;

    if (
        Number(minBudget) < 0 ||
        Number(maxBudget) < 0
    ) {

        return alert("Budget cannot be negative.");

    }

    if (
        minBudget !== "" &&
        maxBudget !== "" &&
        Number(minBudget) > Number(maxBudget)
    ) {

        return alert(
            "Minimum budget cannot exceed maximum budget."
        );

    }

    const params = new URLSearchParams({
        keyword,
        skill,
        minBudget,
        maxBudget
    });

    projectSearchButton.disabled = true;

    try {

        const response = await fetch(
            `/api/projects?${params.toString()}`,
            { cache: "no-store" }
        );

        if (response.status === 401) {

            window.location.replace("login.html");

            return;

        }

        const result = await response.json();

        if (!response.ok || !result.success) {

            return alert(result.message);

        }

        projectSkillFilter.replaceChildren(
            new Option("All Skills", "")
        );

        result.catalogue.forEach(item => {

            projectSkillFilter.add(

                new Option(
                    item.SkillName,
                    String(item.SkillID)
                )

            );

        });

        projectSkillFilter.value = skill;

        displayProjects(result.projects);

    } catch (error) {

        console.error("Project loading error:", error);

        alert("Unable to load projects.");

    } finally {

        projectSearchButton.disabled = false;

    }

}


// Connect search button

if (projectSearchButton && projectList && projectSkillFilter) {

    projectSearchButton.addEventListener(
        "click",
        loadAvailableProjects
    );

    loadAvailableProjects();

}
