# rda-vehicle-management
Full-stack Road Development Authority (RDA) vehicle history and fleet management web app with multi-sheet Excel import/export, lifecycle event tracking, and customizable Excel-column analytics.
Extended Project Description (for your README / portfolio / documentation)

RDA Vehicle History & Fleet Management System is a full-stack web application built with React, Tailwind CSS, Node.js, Express, MongoDB, and SheetJS (xlsx) to centralize and analyze the Road Development Authority's vehicle fleet records.

Key Capabilities:

Multi-Sheet Excel Import & Export: Automatically detects header rows and maps 38 RDA vehicle columns (registration, chassis/engine specs, takeover/registration dates, locations, assignments, repairs, insurance, and disposal) across multiple Excel sheets with duplicate handling and audit logging.
Customizable Excel-Column Dashboard: Real-time fleet KPIs and dynamic breakdown cards for any Excel column with click-to-filter navigation into the registry.
Fleet Registry & Search: Multi-column search, quick status filters, column presets, and filtered .xlsx export.
Vehicle Lifecycle History: Chronological timeline tracking transfers, driver/officer assignments, repairs, insurance updates, and disposal notes with automatic audit logging on record updates.
