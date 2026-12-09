MEMBER 4 - ASSIGNMENT AND PAYMENT MODULE
PUSL2019 - AI Projects and Services Freelancing Platform

PACKAGE CONTENTS
----------------
SQL_Files/
  IMR.sql
    Original group database creation script. It creates the AI_Freelancing_Platform
    database and its tables and existing group objects.

  Member4_Final_Integrated.sql
    Member 4 implementation. It adds:
      - TR_M4_Assignment_UpdateProjectAndProposal
      - TR_M4_Payment_PreventOverpayment
      - fn_M4_CalculateNetPayment
      - fn_M4_GetFreelancerAverageRating
    It also includes verification queries.

Test_Screenshots/
  01_Database_and_Tables.png
    Shows the AI_Freelancing_Platform database and its tables in SSMS.

  02_Assignment_Trigger.png
    Shows the Member 4 Assignment trigger under dbo.Assignment.

  03_Functions_and_Function_Test_Results.png
    Shows both scalar-valued functions and the function test output.
    The net payment example returned 9000.00. The average rating returned
    NULL because no matching client review records were present.

  04_Trigger_Test_Results_Before_Rollback.png
    Shows the trigger test result grids before the transaction rollback.

EXECUTION ORDER
---------------
1. Run IMR.sql only once on a fresh SQL Server database where the group
   schema has not already been created.
2. Run Member4_Final_Integrated.sql after the group tables exist.
3. Do not rerun IMR.sql against an already-created database: its CREATE TABLE
   statements are not guarded against existing tables.
4. If the group database already exists, run only the Member 4 script after
   confirming with the group that these objects have not already been added.

TESTING NOTES
-------------
The function test query returned 9000.00 for a payment amount of 10000 and
platform fee of 1000. The freelancer average rating function executed and
returned NULL because there were no matching client reviews.

The trigger test Messages output reported:
- assignment/project status trigger tests completed;
- valid payment accepted;
- payment trigger blocked overpayment;
- temporary test transaction rolled back successfully.

IMPORTANT: The trigger test Results grid screenshot displayed two payment rows
(600 and 500) before rollback, although the Messages tab reported that the
overpayment was blocked. The temporary records were subsequently checked and
the remaining test payment count was 0. The payment-trigger behaviour should
therefore be rechecked by the group before treating that particular test as
conclusive.

The SQL scripts are provided separately so the group can integrate the Member 4
objects into its final master database script without duplicating the original
schema or existing objects.
