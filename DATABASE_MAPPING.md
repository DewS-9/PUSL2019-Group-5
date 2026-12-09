# Database mapping used by Member 3 module

This module follows the uploaded SQL Server schema. It does not create or rename database tables.

| Module function | Table(s) used |
|---|---|
| Client profile | `dbo.Client`, `dbo.Individual_Client`, `dbo.Organization_Client` |
| AI skill selection | `dbo.AI_Skill`, `dbo.AI_Category` |
| Create/update project | `dbo.Project` |
| Project requirements | `dbo.Project_Requirement` |
| Project-to-skill relationship | `dbo.Project_Skill` |
| Proposal review | `dbo.Proposal`, `dbo.Freelancer` |
| Accept proposal | `dbo.Proposal`, `dbo.Project`, `dbo.Assignment` |

## Status strings used

- Project: `Open`, `In Progress`, `Cancelled`
- Proposal: `Pending`, `Accepted`, `Rejected`
- Assignment: `Active`

Keep these strings consistent across the other modules and SQL triggers/procedures.
