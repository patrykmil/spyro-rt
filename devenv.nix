{ pkgs, ... }:

{
  # Node/pnpm + lokalny Postgres.
  packages = [
    pkgs.git
    pkgs.jq
    pkgs.curl
    pkgs.skopeo # devenv container copy → GHCR bez Dockera
  ];

  languages.javascript = {
    enable = true;
    package = pkgs.nodejs_24;
    pnpm.enable = true;
    pnpm.install.enable = true;
  };
  languages.typescript.enable = true;

  services.postgres = {
    enable = true;
    package = pkgs.postgresql_17;
    listen_addresses = "127.0.0.1";
    initialDatabases = [
      { name = "spyrosoft"; user = "spyrosoft"; pass = "spyrosoft"; }
      { name = "spyrosoft_test"; user = "spyrosoft"; pass = "spyrosoft"; }
    ];
  };

  processes = {
    api.exec = "pnpm --filter @spyrosoft/api dev";
    web.exec = "pnpm --filter @spyrosoft/web dev";
  };

  scripts = {
    setup.exec = "pnpm install";
    dev.exec = "devenv up";
    test.exec = "pnpm test";
    lint.exec = "pnpm lint";
    api.exec = "pnpm --filter @spyrosoft/api dev";
    web.exec = "pnpm --filter @spyrosoft/web dev";
    db-generate.exec = "pnpm --filter @spyrosoft/database generate";
    db-migrate.exec = "pnpm --filter @spyrosoft/database migrate";
    db-seed.exec = "pnpm --filter @spyrosoft/database seed";
  };

  # PGHOST/PGPORT ustawia devenv (port bywa alokowany dynamicznie).
  enterShell = ''
    export DATABASE_URL="postgres://spyrosoft:spyrosoft@$PGHOST:$PGPORT/spyrosoft"
    export TEST_DATABASE_URL="postgres://spyrosoft:spyrosoft@$PGHOST:$PGPORT/spyrosoft_test"
    export API_ORIGIN="http://127.0.0.1:3001"
  '';

  enterTest = ''
    pnpm test
  '';
}
