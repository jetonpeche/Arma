using System.Security.Cryptography;
using System.Threading.RateLimiting;
using back;
using back.Extensions;
using back.Models;
using FluentValidation;
using LiteDB;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.Extensions.FileProviders;

var builder = WebApplication.CreateBuilder(args);

string cheminCleRsa = builder.Configuration.GetValue<string>("cheminCleRsa")!;

RSA rsa = RSA.Create();

if (!Directory.Exists("Rsa"))
    Directory.CreateDirectory("Rsa");

if (!Directory.Exists("Photos"))
     Directory.CreateDirectory("Photos");

// creer la cle une seule fois
if (!File.Exists(cheminCleRsa))
{
    // cree un fichier bin pour signer le JWT
    var clePriver = rsa.ExportRSAPrivateKey();
    File.WriteAllBytes(cheminCleRsa, clePriver);
}

// recupere la cl�
rsa.ImportRSAPrivateKey(File.ReadAllBytes(cheminCleRsa), out _);
builder.Services.AjouterSecuriteJwt(rsa);

builder.Services.AddEndpointsApiExplorer();
builder.Services.AjouterSwagger();

builder.Services.AddMemoryCache();
builder.Services.AddHttpClient();
builder.Services.AddValidatorsFromAssemblyContaining<Program>();
builder.Services.AddCors(options =>
{
    options.AddDefaultPolicy(policy =>
    {
        if (builder.Environment.IsDevelopment())
        {
            policy.WithOrigins("http://localhost:4200", "https://jetonpeche.fr", "https://www.jetonpeche.fr")
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        }
        else
        {
            policy.WithOrigins("https://jetonpeche.fr", "https://www.jetonpeche.fr")
                  .AllowAnyHeader()
                  .AllowAnyMethod();
        }
    });
});
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(httpContext =>
    {
        string ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "inconnu";
        return RateLimitPartition.GetSlidingWindowLimiter($"global:{ip}", _ => new SlidingWindowRateLimiterOptions
        {
            PermitLimit = 150,
            Window = TimeSpan.FromMinutes(1),
            SegmentsPerWindow = 5,
            QueueLimit = 0
        });
    });
    options.OnRejected = async (context, token) =>
    {
        if (context.Lease.TryGetMetadata(MetadataName.RetryAfter, out var retryAfter))
            context.HttpContext.Response.Headers.RetryAfter = ((int)retryAfter.TotalSeconds).ToString();

        await context.HttpContext.Response.WriteAsync("Trop de requêtes. Veuillez patienter avant de réessayer.", token);
    };

    options.AddPolicy("auth-anti-spam", httpContext =>
    {
        string ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "inconnu";
        return RateLimitPartition.GetSlidingWindowLimiter(ip, _ => new SlidingWindowRateLimiterOptions
        {
            PermitLimit = 5,
            Window = TimeSpan.FromMinutes(1),
            SegmentsPerWindow = 2,
            QueueLimit = 0
        });
    });

    options.AddPolicy("public-anti-spam", httpContext =>
    {
        string ip = httpContext.Connection.RemoteIpAddress?.ToString() ?? "inconnu";
        return RateLimitPartition.GetSlidingWindowLimiter(ip, _ => new SlidingWindowRateLimiterOptions
        {
            PermitLimit = 60,
            Window = TimeSpan.FromMinutes(1),
            SegmentsPerWindow = 4,
            QueueLimit = 0
        });
    });
});
builder.Services.AjouterService(rsa);

var app = builder.Build();

// pour que api sache que la requete est de confiance et sécurisée par nginx dans docker
app.UseForwardedHeaders(new()
{
     ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto
});

app.UseCors();
app.UseRateLimiter();

// Headers de sécurité HTTP + protection anti-bots IA & scanners
string[] userAgentsBloques =
[
    "gptbot", "chatgpt-user", "oai-searchbot", "claudebot", "claude-web", "anthropic-ai",
    "google-extended", "ccbot", "bytespider", "perplexitybot", "amazonbot", "meta-externalagent",
    "facebookbot", "applebot-extended", "diffbot", "cohere-ai", "scrapy", "dataforseobot",
    "semrushbot", "ahrefsbot", "mj12bot", "dotbot", "blexbot", "petalbot", "yandexbot", "baiduspider",
    "sqlmap", "nikto", "nmap", "masscan", "zgrab", "nuclei", "wpscan", "dirbuster", "gobuster", "ffuf"
];

app.Use(async (context, next) =>
{
    context.Response.Headers.TryAdd("X-Content-Type-Options", "nosniff");
    context.Response.Headers.TryAdd("X-Frame-Options", "DENY");
    context.Response.Headers.TryAdd("Referrer-Policy", "strict-origin-when-cross-origin");
    context.Response.Headers.TryAdd("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    context.Response.Headers.TryAdd("X-Robots-Tag", "noai, noimageai");

    string path = context.Request.Path.Value ?? "";
    if (!path.StartsWith("/api/bot-discord", StringComparison.OrdinalIgnoreCase))
    {
        string ua = context.Request.Headers.UserAgent.ToString();
        if (!string.IsNullOrEmpty(ua))
        {
            foreach (string bot in userAgentsBloques)
            {
                if (ua.Contains(bot, StringComparison.OrdinalIgnoreCase))
                {
                    context.Response.StatusCode = StatusCodes.Status403Forbidden;
                    await context.Response.WriteAsync("Accès refusé.");
                    return;
                }
            }
        }
    }

    await next();
});

// permet d'avoir acces au fichier du dossier Photos par url
app.UseStaticFiles(new StaticFileOptions
{
    // Le ContentRootPath sera toujours /app dans ton conteneur
    FileProvider = new PhysicalFileProvider(
        Path.Combine(builder.Environment.ContentRootPath, "Photos")
    ),
    RequestPath = "/Photos",
    OnPrepareResponse = ctx =>
    {
        ctx.Context.Response.Headers.Append("Access-Control-Allow-Origin", "*");
        ctx.Context.Response.Headers.Append("Access-Control-Allow-Headers", "*");
        ctx.Context.Response.Headers.Append("Access-Control-Allow-Methods", "GET, HEAD, OPTIONS");
    }
});

// l'ordre est important
app.UseAuthentication();
app.UseAuthorization();

// Swagger uniquement en développement (ne pas exposer la cartographie de l'API en prod)
if (app.Environment.IsDevelopment())
{
    app.UseSwagger();
    // cacher la liste des models import / export dans swagger
    app.UseSwaggerUI(x => x.DefaultModelsExpandDepth(-1));
}

app.AjouterRouteAPI();

// init la banque
using (var db = new LiteDatabase(Constant.BDD_NOM))
{
     var banque = db.GetCollection<Banque>().FindOne(x => x.Id == 1);

     if (banque is null)
        db.GetCollection<Banque>().Insert(new Banque { Id = 1, Argent = 0 });
}

app.Run();
