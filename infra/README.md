# Infrastructure

Infrastructure-as-code and deployment support belong here as the project adopts them.

- `docker/`: local development containers and compose definitions.
- `deployment/`: environment-specific deployment configuration.
- `monitoring/`: dashboards, alert rules and operational configuration.

Do not commit credentials, state files, production data or generated secrets. Keep local, staging and production configuration separate. Add infrastructure only when a real deployment requirement exists.
