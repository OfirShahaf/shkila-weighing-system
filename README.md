# Forklift Weighing Interface

A web-based operator interface built for an existing forklift weighing process in a manufacturing environment.

The application does not replace the weighing infrastructure itself. It connects to an existing weighing web service and scale/controller, reads the current gross weight, loads configuration data from SQL Server, calculates the net weight according to the selected tare, and stores the completed weighing result for downstream processing.

## Main flow

1. The operator requests a live weight reading from the existing weighing service.
2. Tare, material group and source options are loaded from SQL Server.
3. The operator selects the relevant values and destination.
4. The server validates the selections, calculates the net weight and writes the result to SQL Server.

## Main features

- On-demand weight reading from an existing ASMX web service
- Integration with an existing scale/controller on the local network
- SQL Server configuration for tares, groups and material/source values
- Net-weight calculation and server-side validation
- Submission of completed weighing results to SQL Server
- Hebrew RTL operator interface designed for tablet use
- Mock mode for development and testing without access to the physical scale

## Tech stack

**Frontend:** React, Vite  
**Backend:** Node.js, Express  
**Database:** SQL Server  
**Integration:** REST API, ASMX web service

## Project structure

```text
client/   React operator interface
server/   Express API, weighing-service integration and SQL access
```

## Configuration

Production network addresses and credentials are intentionally not stored in the repository. The required values are configured through local environment files.

Server example (`server/.env`):

```env
SQL_CONNECTION_STRING=Server=<sql-server>;Database=<database>;User Id=<user>;Password=<password>;Encrypt=false;TrustServerCertificate=true
SHKILA_ASMX_URL=http://<weighing-service-host>:<port>/ShkilaWS.asmx
SCALE_IP=<scale-controller-ip>
MOCK_MODE=0
MOCK_GROSS_WEIGHT=560
```

Client example (`client/.env`):

```env
VITE_API_URL=http://localhost:4000
```

The repository includes `.env.example` files for both sides of the application.

## Running locally

### Server

```bash
cd server
npm install
npm run dev
```

### Client

```bash
cd client
npm install
npm run dev
```

For testing without the factory weighing service, set `MOCK_MODE=1` in `server/.env`.

## Notes

This is a cleaned portfolio version of the project. Internal network addresses, credentials and production data are excluded, while the original integration points and application flow are kept in place.
