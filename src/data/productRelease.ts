export const productRelease = {
  repository: "tse-wei-chen/hs-sql-agent",
  version: "3.3.0",
  tag: "v3.3.0",
  releaseStatus: "published",
  sourceRef: "f16cae2a847472b9eb34ee981ffa650f2abcde64",
  historicalTags: ["v3.2.0", "v3.1.0", "v3.0.0"],
  sources: {
    version: "backend/Directory.Build.props",
    overview: "README.md",
    changelog: "CHANGELOG.md",
    deployment: "deploy/README.md",
    configurationSchema: "deploy/appsettings.schema.json",
    container: "Dockerfile",
    migration: "scripts/migrate-deployment.mjs",
    serverEmbedding: "backend/src/Modules/HsSqlAgent.Server/README.md",
    standardHosting: "backend/src/Modules/HsSqlAgent.Hosting/README.md",
    approvalContracts:
      "backend/src/Modules/HsSqlAgent.Approvals.Abstractions/DmlApprovalContracts.cs",
    webhookApprovals:
      "backend/src/Modules/HsSqlAgent.Approvals.Webhook/README.md",
    dmlTool: "backend/src/Modules/HsSqlAgent.Server/Tools/SqlAgentTool.Dml.cs",
    queryTool:
      "backend/src/Modules/HsSqlAgent.Server/Tools/SqlAgentTool.Query.cs",
    mcpToolResults:
      "backend/src/Modules/HsSqlAgent.Server/Models/McpToolResults.cs",
    mcpBuiltInCatalog: "backend/src/Common/Models/McpBuiltInTools.cs",
    sqlExplainController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/SqlExplainController.cs",
    sqlExplainContextController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/SqlExplainContextController.cs",
    runtimeDoctorController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/RuntimeDoctorController.cs",
    runtimeDoctorAnalyzer:
      "backend/src/Modules/HsSqlAgent.Server/Services/RuntimeDoctorAnalyzer.cs",
    systemReadiness: "frontend/app/lib/systemReadiness.ts",
    permissions:
      "backend/src/Modules/Auth.Service/Authorization/PermissionCanonicalPaths.cs",
    mcpBuiltIns:
      "backend/src/Modules/Admin.Service/Services/McpAccessKeyService.cs",
    mcpRateLimit:
      "backend/src/Modules/Admin.Service/Models/McpKeyRateLimitMode.cs",
    authController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/AuthController.cs",
    memberController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/MemberController.cs",
    roleController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/RoleController.cs",
    runtimeAdminController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/RuntimeAdminController.cs",
    dbManagementController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/DbManagementController.cs",
    customSqlToolController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/CustomSqlToolController.cs",
    securityPolicyController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/SecurityPolicyController.cs",
    credentialController:
      "backend/src/Modules/HsSqlAgent.Server/Controllers/CredentialController.cs",
    sqlCompilerPackages: "backend/Directory.Packages.props",
  },
} as const;
