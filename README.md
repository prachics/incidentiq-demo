# IncidentIQ interactive demo

A static, sample-data walkthrough of incident response. An agent investigates an alert, proposes a response, and waits for a person to approve, edit, or reject it.

[Live demo](https://prachics.github.io/incidentiq-demo/) · [Main IncidentIQ repository](https://github.com/prachics/incidentiq)

All demo investigations, actions, and quality metrics are illustrative. The sample workflow runs in the browser without a connected backend, model, or production system. Reset demo restores the starting scenarios. Reloading also clears decisions recorded during the session.

## Run and build

Run these commands from the repository root with Node.js 24.

```sh
npm --prefix frontend ci
npm --prefix frontend run dev -- --host 127.0.0.1
npm --prefix frontend test
npm --prefix frontend run lint
npm --prefix frontend run build
```

GitHub Pages serves the root `index.html` and `assets/`. After rebuilding, replace those published build files with `frontend/dist/index.html` and `frontend/dist/assets/`, and commit the new build along with the source change. Vite uses relative asset URLs for the GitHub Pages repository path.

The editable React/TypeScript source in `frontend/` derives from [the main IncidentIQ frontend at 603cc8a](https://github.com/prachics/incidentiq/tree/603cc8a/frontend). This repository owns the standalone demo experience.
