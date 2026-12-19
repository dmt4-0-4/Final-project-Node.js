# Why two databases

| Essence | Database | Justification |
|---|---|---|
| User | PostgreSQL | A unique email is created in the same transaction as the profile. |
| Patient | PostgreSQL | One-to-one relationship with User; records reference the patient. |
| Doctor | PostgreSQL | Many-to-many relationship with clinics |
| Clinic | PostgreSQL | Foreign keys prevent the deletion of a clinic that has associated records. |
| Appointment | PostgreSQL | Relationships, transactions, and a partial unique index versus double entry |
| Prescription | MongoDB | The document is read and modified in its entirety; the remedies are embedded within it. |

**Embedding and links.** Medications are embedded, as they do not exist independently of the prescription. `appointmentId`, `patientId`, and `doctorId` are references to PostgreSQL.

**Limitation.** There are no shared transactions or foreign keys between the databases. Data integrity is enforced by the service layer: a prescription can only be created for an existing, completed encounter, and a completed encounter cannot be deleted.