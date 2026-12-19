# Architecture

```mermaid
flowchart TD
  Client[React / Swagger / curl] --> MW[Middleware: logging, helmet, CORS, rate limit, JSON]
  MW --> C[Controllers: routing, auth, validation]
  C --> S[Services: business rules]
  S --> R[Repositories: data access]
  R -->|Prisma| PG[(PostgreSQL)]
  R -->|Mongoose| MG[(MongoDB)]
  C -. errors .-> EH[Global error handler]
```

# ER-diagram

```mermaid
erDiagram
  USER ||--o| PATIENT : has
  USER ||--o| DOCTOR : has
  DOCTOR ||--o{ DOCTOR_CLINIC : works
  CLINIC ||--o{ DOCTOR_CLINIC : employs
  PATIENT ||--o{ APPOINTMENT : books
  DOCTOR ||--o{ APPOINTMENT : receives
  CLINIC ||--o{ APPOINTMENT : hosts
  APPOINTMENT ||--o{ PRESCRIPTION : "referenced by (MongoDB)"
  PRESCRIPTION ||--|{ MEDICATION : embeds

  USER { uuid id PK
    string email UK
    string passwordHash
    enum role }
  PATIENT { uuid id PK
    uuid userId FK
    string fullName
    date birthDate }
  DOCTOR { uuid id PK
    uuid userId FK
    string fullName
    string specialization }
  CLINIC { uuid id PK
    string name UK
    string address }
  DOCTOR_CLINIC { uuid doctorId FK
    uuid clinicId FK }
  APPOINTMENT { uuid id PK
    uuid patientId FK
    uuid doctorId FK
    uuid clinicId FK
    datetime startsAt
    enum status
    string reason }
  PRESCRIPTION { objectId _id PK
    string appointmentId
    string patientId
    string doctorId
    string notes }
  MEDICATION { string name
    string dosage
    string frequency
    int durationDays }
```