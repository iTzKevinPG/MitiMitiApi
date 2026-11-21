import { defineRailway, github, project, service } from "railway/iac";
// This repository manages only its own resources in the environment. Other
// repositories export their own partial name.
// See https://docs.railway.com/infrastructure-as-code#multi-repo-projects
export const partial = "MitiMitiApi";
export default defineRailway(() => {
  const MitiMitiApi = service("MitiMitiApi", {
    source: github("iTzKevinPG/MitiMitiApi", { branch: "main", checkSuites: true }),
    build: { buildCommand: "npm ci && npm run build", buildEnvironment: "V3", builder: "RAILPACK" },
    start: "npm run start:prod",
    preDeploy: "npm run migrate:deploy",
    replicas: { "us-east4-eqdc4a": 1 },
    deploy: { limitOverride: { containers: { cpu: 8, memoryBytes: 8000000000 } }, sleepApplication: true },
    domains: [{ domain: "mitimitiapi.itzkevindev.tech", port: 3000 }],
    networking: { privateNetworkEndpoint: "fairsplitapi" },
  });

  return project("ItzKevinProjectsCore", {
    variables: { managed: false },
    resources: [MitiMitiApi],
  });
});
