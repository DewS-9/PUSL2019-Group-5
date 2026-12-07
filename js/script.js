
// Shared frontend utilities

const byId = id => document.getElementById(id);

const value = id => byId(id).value.trim();

async function apiRequest(url, method = "GET", data) {

    const options = {
        method,
        cache: "no-store"
    };

    if (data !== undefined) {

        options.headers = {
            "Content-Type": "application/json"
        };

        options.body = JSON.stringify(data);

    }

    const response = await fetch(url, options);
    const result = await response.json();

    return { response, result };

}

function redirectIfUnauthorized(response) {

    if (response.status !== 401) {
        return false;
    }

    window.location.replace("login.html");

    return true;

}

// Freelancer Registration

const registerForm = byId("registerForm");

if (registerForm) {

    registerForm.addEventListener("submit", async event => {

        event.preventDefault();

        const firstName = value("firstName");
        const lastName = value("lastName");
        const email = value("email");
        const phone = value("phone");
        const country = value("country");
        const jobTitle = value("jobTitle");

        const password = byId("password").value;
        const confirmPassword = byId("confirmPassword").value;

        if (password.length < 8) {

            return alert("Password must contain at least 8 characters.");

        }

        if (password !== confirmPassword) {

            return alert("Passwords do not match.");

        }

        try {

            const { response, result } = await apiRequest(
                "/api/register",
                "POST",
                {
                    firstName, lastName, email,
                    phone, country, jobTitle, password
                }
            );

            alert(result.message);

            if (response.ok && result.success) {
                window.location.href = "login.html";
            }

        } catch (error) {

            console.error(error);
            alert("Unable to connect to the server.");

        }

    });

}

// Freelancer Login

const loginForm = byId("loginForm");

if (loginForm) {

    loginForm.addEventListener("submit", async event => {

        event.preventDefault();

        const email = value("email");
        const password = byId("password").value;

        if (!email || !password) {
            return alert("Please fill in all fields.");
        }

        try {

            const { response, result } = await apiRequest(
                "/api/login",
                "POST",
                { email, password }
            );

            alert(result.message);

            if (response.ok && result.success) {
                window.location.href = "dashboard.html";
            }

        } catch (error) {

            console.error(error);
            alert("Unable to connect to the server.");

        }

    });

}

// Freelancer Logout

document.querySelectorAll(
    'nav a[href="login.html"]'
).forEach(link => {

    if (link.textContent.trim().toLowerCase() !== "logout") {
        return;
    }

    link.addEventListener("click", async event => {

        event.preventDefault();

        if (!confirm("Are you sure you want to log out?")) {
            return;
        }

        try {

            const { response, result } = await apiRequest(
                "/api/logout",
                "POST"
            );

            alert(result.message);

            if (response.ok && result.success) {
                window.location.replace("login.html");
            }

        } catch (error) {

            console.error(error);
            alert("Unable to log out.");

        }

    });

});

// Freelancer Profile Management

const profileForm = byId("profileForm");

if (profileForm) {

    const saveButton = profileForm.querySelector(
        'button[type="submit"]'
    );

    saveButton.disabled = true;

    const fields = {
        firstName: "FirstName",
        lastName: "LastName",
        email: "Email",
        phone: "Phone",
        country: "Country",
        jobTitle: "JobTitle",
        portfolioUrl: "PortfolioURL",
        hourlyRate: "HourlyRate",
        availability: "Availability"
    };

    async function loadProfile() {

        try {

            const { response, result } = await apiRequest(
                "/api/profile"
            );

            if (redirectIfUnauthorized(response)) {
                return;
            }

            if (!response.ok || !result.success) {
                return alert(result.message);
            }

            Object.entries(fields).forEach(([id, key]) => {

                byId(id).value = result.profile[key] ??
                    (id === "availability" ? "Available" : "");

            });

            saveButton.disabled = false;

        } catch (error) {

            console.error(error);
            alert("Unable to load profile.");

        }

    }

    loadProfile();

    profileForm.addEventListener("submit", async event => {

        event.preventDefault();

        const data = Object.fromEntries(
            Object.keys(fields).map(id => [id, value(id)])
        );

        if (!data.firstName || !data.lastName || !data.email) {

            return alert("Please complete all required fields.");

        }

        if (data.hourlyRate !== "" &&
            Number(data.hourlyRate) < 0) {

            return alert("Hourly rate cannot be negative.");

        }

        saveButton.disabled = true;

        try {

            const { response, result } = await apiRequest(
                "/api/profile",
                "PUT",
                data
            );

            if (redirectIfUnauthorized(response)) {
                return;
            }

            alert(result.message);

        } catch (error) {

            console.error(error);
            alert("Unable to update profile.");

        } finally {

            saveButton.disabled = false;

        }

    });

}

// Shared Skills and Services Management

function setupManagement(config) {

    const form = byId(config.formId);

    if (!form) {
        return;
    }

    const select = byId(config.selectId);
    const list = byId(config.listId);

    const saveButton = form.querySelector(
        'button[type="submit"]'
    );

    saveButton.disabled = true;

    function displayItems(items) {

        list.replaceChildren();

        if (!items.length) {

            list.className = "empty-state";

            const heading = document.createElement("h3");

            heading.textContent = `No ${config.label}s added yet`;

            const description = document.createElement("p");

            description.textContent =
                `Your AI ${config.label}s will appear here.`;

            list.append(heading, description);

            return;

        }

        list.className = "";

        items.forEach(item => {

            const card = document.createElement("div");
            card.className = "profile-card";

            const heading = document.createElement("h3");
            heading.textContent = item[config.nameKey];

            const details = document.createElement("p");
            details.textContent = config.describe(item);

            // Edit button

            const edit = document.createElement("button");

            edit.type = "button";
            edit.className = "btn";
            edit.textContent = "Edit";

            edit.addEventListener("click", () => {

                select.value = String(item[config.idKey]);

                config.editFields(item);

                form.scrollIntoView({
                    behavior: "smooth"
                });

            });

            // Remove button

            const remove = document.createElement("button");

            remove.type = "button";
            remove.className = "btn";
            remove.textContent = "Remove";
            remove.style.marginLeft = "8px";

            remove.addEventListener("click", async () => {

                if (!confirm(
                    `Remove ${item[config.nameKey]}?`
                )) {
                    return;
                }

                remove.disabled = true;

                try {

                    const { response, result } = await apiRequest(
                        `${config.endpoint}/${item[config.idKey]}`,
                        "DELETE"
                    );

                    if (redirectIfUnauthorized(response)) {
                        return;
                    }

                    alert(result.message);

                    if (response.ok && result.success) {
                        await loadItems();
                    }

                } catch (error) {

                    console.error(error);
                    alert(`Unable to remove ${config.label}.`);

                } finally {

                    remove.disabled = false;

                }

            });

            card.append(heading, details, edit, remove);

            list.append(card);

        });

    }

    // Load catalogue and saved items

    async function loadItems() {

        saveButton.disabled = true;

        try {

            const { response, result } = await apiRequest(
                config.endpoint
            );

            if (redirectIfUnauthorized(response)) {
                return;
            }

            if (!response.ok || !result.success) {
                return alert(result.message);
            }

            select.replaceChildren(

                new Option(
                    result.catalogue.length
                        ? `Select a ${config.label}`
                        : `No ${config.label}s available in database`,
                    ""
                )

            );

            result.catalogue.forEach(item => {

                select.add(new Option(
                    item[config.nameKey],
                    String(item[config.idKey])
                ));

            });

            displayItems(result[config.collection]);

            saveButton.disabled = !result.catalogue.length;

        } catch (error) {

            console.error(error);
            alert(`Unable to load ${config.label}s.`);

        }

    }

    loadItems();

    // Add or update item

    form.addEventListener("submit", async event => {

        event.preventDefault();

        const data = config.getData();

        if (!config.validate(data)) {
            return;
        }

        saveButton.disabled = true;

        try {

            const { response, result } = await apiRequest(
                config.endpoint,
                "POST",
                data
            );

            if (redirectIfUnauthorized(response)) {
                return;
            }

            alert(result.message);

            if (response.ok && result.success) {

                form.reset();
                await loadItems();

            } else {

                saveButton.disabled = false;

            }

        } catch (error) {

            console.error(error);
            alert(`Unable to save ${config.label}.`);
            saveButton.disabled = false;

        }

    });

}

// AI Skills Management

setupManagement({

    formId: "skillForm",
    selectId: "skillId",
    listId: "skillsList",
    endpoint: "/api/skills",
    collection: "skills",
    label: "skill",
    idKey: "SkillID",
    nameKey: "SkillName",

    describe: item =>
        `${item.ProficiencyLevel} | ${item.YearsOfExperience ?? 0} years of experience`,

    editFields: item => {

        byId("proficiency").value = item.ProficiencyLevel;
        byId("experience").value = item.YearsOfExperience ?? 0;

    },

    getData: () => ({
        skillId: value("skillId"),
        proficiency: value("proficiency"),
        experience: value("experience")
    }),

    validate: data => {

        if (!data.skillId ||
            !data.proficiency ||
            data.experience === "") {

            alert("Please complete all fields.");
            return false;

        }

        const years = Number(data.experience);

        if (!Number.isFinite(years) ||
            years < 0 || years > 99) {

            alert("Enter 0–99 years of experience.");
            return false;

        }

        return true;

    }

});

// AI Services Management

setupManagement({

    formId: "serviceForm",
    selectId: "serviceId",
    listId: "servicesList",
    endpoint: "/api/services",
    collection: "services",
    label: "service",
    idKey: "ServiceID",
    nameKey: "ServiceName",

    describe: item =>
        `Custom rate: ${item.CustomRate ?? 0} | Delivery: ${item.DeliveryDays ?? 0} days`,

    editFields: item => {

        byId("customRate").value = item.CustomRate ?? 0;
        byId("deliveryDays").value = item.DeliveryDays ?? "";

    },

    getData: () => ({
        serviceId: value("serviceId"),
        customRate: value("customRate"),
        deliveryDays: value("deliveryDays")
    }),

    validate: data => {

        if (!data.serviceId ||
            data.customRate === "" ||
            data.deliveryDays === "") {

            alert("Please complete all fields.");
            return false;

        }

        const rate = Number(data.customRate);
        const days = Number(data.deliveryDays);

        if (!Number.isFinite(rate) ||
            rate < 0 || rate > 99999999.99) {

            alert("Please enter a valid custom rate.");
            return false;

        }

        if (!Number.isInteger(days) ||
            days < 1 || days > 2147483647) {

            alert("Delivery days must be a positive whole number.");
            return false;

        }

        return true;

    }

});

// Project Search Functionality

const searchButton = byId("searchButton");

if (searchButton) {

    searchButton.addEventListener("click", () => {

        const keyword = value("searchProject");
        const skill = value("skillFilter");
        const minBudget = value("minBudget");
        const maxBudget = value("maxBudget");

        if (Number(minBudget) < 0 ||
            Number(maxBudget) < 0) {

            return alert("Budget cannot be negative.");

        }

        if (minBudget !== "" &&
            maxBudget !== "" &&
            Number(minBudget) > Number(maxBudget)) {

            return alert("Minimum budget cannot exceed maximum budget.");

        }

        alert("Search validation successful. Database connection pending.");

    });

}

// Proposal Submission Validation

const proposalForm = byId("proposalForm");

if (proposalForm) {

    proposalForm.addEventListener("submit", event => {

        event.preventDefault();

        const projectId = value("projectId");
        const bidAmount = value("bidAmount");
        const estimatedDays = value("estimatedDays");
        const coverLetter = value("coverLetter");

        if (Number(bidAmount) <= 0) {
            return alert("Bid amount must be greater than zero.");
        }

        if (Number(estimatedDays) < 1) {
            return alert("Delivery days must be at least 1.");
        }

        if (coverLetter.length < 20) {
            return alert("Cover letter must contain at least 20 characters.");
        }

        if (!projectId) {
            return alert("Please select a project first.");
        }

        alert("Proposal validation successful. Database connection pending.");

    });

}

// My Proposals Filtering

const statusFilter = byId("statusFilter");

if (statusFilter) {

    statusFilter.addEventListener("change", () => {

        const selectedStatus = statusFilter.value;

        document.querySelectorAll(
            "#proposalsTableBody tr[data-status]"
        ).forEach(row => {

            row.style.display =
                !selectedStatus ||
                row.dataset.status === selectedStatus
                    ? ""
                    : "none";

        });

    });

}

// Proposal Statistics

const proposalsTableBody = byId("proposalsTableBody");

if (proposalsTableBody) {

    const rows = [
        ...proposalsTableBody.querySelectorAll("tr[data-status]")
    ];

    const counts = {

        totalProposals: rows.length,

        pendingProposals: rows.filter(
            r => r.dataset.status === "Pending"
        ).length,

        acceptedProposals: rows.filter(
            r => r.dataset.status === "Accepted"
        ).length,

        rejectedProposals: rows.filter(
            r => r.dataset.status === "Rejected"
        ).length

    };

    Object.entries(counts).forEach(([id, count]) => {

        if (byId(id)) {
            byId(id).textContent = count;
        }

    });

}
