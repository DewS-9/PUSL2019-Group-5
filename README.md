# SQL Server database setup order

This client module uses Microsoft SQL Server and the database `AI_Freelancing_Platform`.

## Scripts supplied in this package

1. `01_schema_and_base_triggers.sql` – the main schema supplied by the group, including the core tables, constraints, indexes and subtype-validation triggers.
2. Member 4's integrated SQL script – **not included in this ZIP because it was not supplied with the latest upload**. It contains additional project/proposal/assignment/payment triggers and UDFs.
3. The group's sample-data INSERT script – run after the required tables and objects are created.
4. `03_member5_reporting_views_and_procedures.sql` – the additional Member 5 script supplied with the latest message. It creates reporting views and stored procedures.

Run scripts 1–4 in SQL Server Management Studio (SSMS), in the order above. The Member 5 script explicitly depends on Member 4's UDFs:

- `dbo.fn_M4_GetFreelancerAverageRating`
- `dbo.fn_M4_CalculateNetPayment`

Do not run the Member 5 script before these functions exist. The script also assumes the status values described in its header.

## Objects from the Member 5 script used by this client module

- `dbo.vw_M5_ClientProjectSummary` – dashboard and client summary report.
- `dbo.vw_M5_ProjectPaymentSummary` – assigned project payment details.
- `dbo.usp_M5_GetProjectReport` – filtered project report and status summary.
- `dbo.usp_M5_FindFreelancersForProject` – skill-based freelancer matching for an individual project.

Other Member 5 objects are primarily platform-wide or freelancer/manager reporting and are not exposed in the client portal because they may contain information outside the signed-in client's own projects.
