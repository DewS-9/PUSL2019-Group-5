# Integration of Member 5 reporting objects into Member 3 client module

The latest SQL attachment is not a new table-creation script. It defines four views and three stored procedures. This project uses the client-relevant objects:

| SQL object | Used by | Purpose |
|---|---|---|
| `vw_M5_ClientProjectSummary` | Dashboard and `/client/reports` | Client's project totals and completed-payment total |
| `vw_M5_ProjectPaymentSummary` | `/client/reports` | Assignment-level payments, fees and outstanding balance |
| `usp_M5_GetProjectReport` | `/client/reports` | Client-filtered project report plus project-status summary (two result sets) |
| `usp_M5_FindFreelancersForProject` | `/client/projects/:projectId/matches` | Active freelancers ranked by required-skill match and average client rating |

The following Member 5 objects are intentionally not exposed to the client role:

- `vw_M5_FreelancerProjectSummary`
- `vw_M5_AIServiceCategoryReport`
- `usp_M5_GetRevenueReport`

These are platform-wide, freelancer-wide or revenue reports and should be assigned to an administrator/manager page if the group decides to implement that role.

## Proposal acceptance and Member 4 triggers

When the client accepts a proposal, this module updates `ProposalStatus` to `Accepted`. It then checks whether an `Assignment` already exists before inserting one. This is intended to coexist with a Member 4 trigger that may create the assignment automatically. It also sets the project status to `Assigned` only if a trigger has not already changed the status, and rejects the other pending proposals for that project.

Before integrating, ask Member 4 to confirm the exact trigger behaviour and status values. If their trigger has different rules, align the route with those rules so the assignment is never duplicated.
