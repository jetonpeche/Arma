using System.Reflection;
using System.Security.Cryptography;
using back.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Protocols.OpenIdConnect;
using Microsoft.IdentityModel.Tokens;
using Microsoft.OpenApi;
using Services.Jwts;
using Services.Mdp;

namespace back.Extensions
{
    public static class IServiceCollectionExtension
    {
        public static IServiceCollection AjouterService(this IServiceCollection _service, RSA _rsa)
        {
            _service
                .AddSingleton<IJwtService>(new JwtService(_rsa, ""))
                .AddSingleton<IMdpService, MdpService>()
                .AddScoped<PropositionAchatService>();

            // donne acces a httpContext dans les validators
            _service.AddHttpContextAccessor();

            return _service;
        }

          public static IServiceCollection AjouterSecuriteJwt(this IServiceCollection _service, RSA _rsa)
          {
               _service.AddAuthorizationBuilder();
               _service.AddAuthentication(options =>
               {
                    options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
                    options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
                    options.DefaultScheme = JwtBearerDefaults.AuthenticationScheme;
               })
               .AddJwtBearer(option =>
               {
                    option.TokenValidationParameters = new TokenValidationParameters
                    {
                         ValidateIssuer = false,
                         ValidateAudience = false,
                         ValidateIssuerSigningKey = true,
                         ValidateLifetime = true,
                         RequireSignedTokens = true,
                         ClockSkew = TimeSpan.FromMinutes(1)
                    };

                    option.Configuration = new OpenIdConnectConfiguration
                    {
                         SigningKeys = { new RsaSecurityKey(_rsa) }
                    };

                    option.MapInboundClaims = false;
               });

               return _service;
          }

          public static IServiceCollection AjouterSwagger(this IServiceCollection _service)
        {
            _service.AddSwaggerGen(swagger =>
            {
                // genere un XML et permet de voir la doc dans swagger pour chaque Routes API
                string xmlNomFichier = $"{Assembly.GetExecutingAssembly().GetName().Name}.xml";
                swagger.IncludeXmlComments(Path.Combine(AppContext.BaseDirectory, xmlNomFichier));
                // ajout d'une option pour mettre le token en mode Bearer
                swagger.AddSecurityDefinition("Bearer", new OpenApiSecurityScheme
                {
                    // ou le trouver
                    In = ParameterLocation.Header,

                    // description
                    Description = "Token",

                    // nom dans le header
                    Name = "Authorization",
                    Type = SecuritySchemeType.Http,
                    BearerFormat = "JWT",

                    // JWT de type Bearer
                    Scheme = "Bearer"
                });

                swagger.AddSecurityRequirement(document => new OpenApiSecurityRequirement
                {
                    [new OpenApiSecuritySchemeReference("Bearer", document)] = []
                });
            });

            return _service;
        }
    }
}
