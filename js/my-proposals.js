
// My Proposals page elements

const myProposalsTable =
    document.getElementById("proposalsTableBody");

const myStatusFilter =
    document.getElementById("statusFilter");

let savedProposals = [];


// Display proposal statistics

function displayStatistics(statistics) {

    document.getElementById("totalProposals").textContent =
        statistics.total;

    document.getElementById("pendingProposals").textContent =
        statistics.pending;

    document.getElementById("acceptedProposals").textContent =
        statistics.accepted;

    document.getElementById("rejectedProposals").textContent =
        statistics.rejected;

}


// Display proposal records

function displayMyProposals(proposals) {

    myProposalsTable.replaceChildren();

    const selectedStatus = myStatusFilter.value;

    const filteredProposals = proposals.filter(proposal =>

        selectedStatus === "" ||
        proposal.ProposalStatus === selectedStatus

    );

    if (filteredProposals.length === 0) {

        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 5;

        cell.className = "no-data";

        cell.textContent = selectedStatus === ""
            ? "No proposals submitted yet."
            : "No proposals match the selected status.";

        row.appendChild(cell);

        myProposalsTable.appendChild(row);

        return;

    }

    filteredProposals.forEach(proposal => {

        const row = document.createElement("tr");

        row.dataset.status = proposal.ProposalStatus;

        // Project title

        const projectCell = document.createElement("td");

        projectCell.textContent = proposal.ProjectTitle;

        // Bid amount

        const bidCell = document.createElement("td");

        bidCell.textContent = proposal.BidAmount == null
            ? "--"
            : Number(proposal.BidAmount).toFixed(2);

        // Delivery days

        const daysCell = document.createElement("td");

        daysCell.textContent = proposal.EstimatedDays ?? "--";

        // Submitted date

        const dateCell = document.createElement("td");

        dateCell.textContent = proposal.SubmittedDate
            ? String(proposal.SubmittedDate).slice(0, 10)
            : "--";

        // Proposal status

        const statusCell = document.createElement("td");

        statusCell.textContent = proposal.ProposalStatus;

        const statusClasses = {

            Pending: "status-pending",

            Accepted: "status-accepted",

            Rejected: "status-rejected"

        };

        statusCell.className =
            statusClasses[proposal.ProposalStatus] || "";

        row.append(

            projectCell,

            bidCell,

            daysCell,

            dateCell,

            statusCell

        );

        myProposalsTable.appendChild(row);

    });

}


// Load proposals from SQL Server

async function loadMyProposals() {

    try {

        const response = await fetch("/api/my-proposals", {

            cache: "no-store"

        });

        if (response.status === 401) {

            window.location.replace("login.html");

            return;

        }

        const result = await response.json();

        if (!response.ok || !result.success) {

            throw new Error(
                result.message || "Unable to load proposals."
            );

        }

        savedProposals = result.proposals;

        displayStatistics(result.statistics);

        displayMyProposals(savedProposals);

    } catch (error) {

        console.error("My proposals error:", error);

        myProposalsTable.replaceChildren();

        const row = document.createElement("tr");

        const cell = document.createElement("td");

        cell.colSpan = 5;

        cell.textContent = "Unable to load proposals.";

        row.appendChild(cell);

        myProposalsTable.appendChild(row);

        alert(error.message);

    }

}


// Filter proposals

myStatusFilter.addEventListener("change", function () {

    displayMyProposals(savedProposals);

});


// Load page information

loadMyProposals();


// Logout functionality

const myProposalsLogout = document.querySelector(
    'nav a[href="login.html"]'
);

if (myProposalsLogout) {

    myProposalsLogout.addEventListener(
        "click",
        async function (event) {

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

        }
    );

}
