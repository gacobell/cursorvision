using UIASvc;

var builder = WebApplication.CreateBuilder(args);
builder.Services.AddSingleton<UiaBridge>();

var app = builder.Build();

app.MapGet("/", () => new { ok = true, name = "alfrd-uia", version = "0.1.0" });

app.MapGet("/hit-test", (int x, int y, UiaBridge uia) =>
{
    var el = uia.ElementFromPoint(x, y);
    return el is null ? Results.NotFound() : Results.Json(el);
});

app.MapGet("/tree", (int x, int y, int depth, UiaBridge uia) =>
{
    var root = uia.TreeFromPoint(x, y, Math.Clamp(depth, 0, 4));
    return root is null ? Results.NotFound() : Results.Json(root);
});

app.MapPost("/focus", (FocusReq req, UiaBridge uia) =>
{
    var ok = uia.Focus(req.RuntimeId);
    return ok ? Results.Ok(new { focused = true }) : Results.BadRequest();
});

app.Run();

record FocusReq(int[] RuntimeId);

