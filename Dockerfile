# Recipe for the hosted app (used by Render). It builds ONE package that contains both
# the React website and the ASP.NET Core API, in three stages:
#   1. "web": build the React app with Node        → static files (index.html, JS, CSS)
#   2. "api": build the .NET API with the .NET SDK → SajiloYatra.Api.dll
#   3. final: a small image with only the .NET runtime, the API, and the website in wwwroot
# Only stage 3 is kept, so the result is small and contains no source code or build tools.

# ---- 1. React website
FROM node:22-alpine AS web
WORKDIR /web
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# ---- 2. .NET API
FROM mcr.microsoft.com/dotnet/sdk:9.0 AS api
WORKDIR /src
COPY backend/SajiloYatra.Api/SajiloYatra.Api.csproj ./
RUN dotnet restore
COPY backend/SajiloYatra.Api/ ./
RUN dotnet publish -c Release -o /app --no-restore

# ---- 3. What actually runs on the server
FROM mcr.microsoft.com/dotnet/aspnet:9.0
WORKDIR /app
COPY --from=api /app ./
COPY --from=web /web/dist ./wwwroot
ENV ASPNETCORE_ENVIRONMENT=Production
# Render sets PORT (Program.cs listens on it). 10000 is Render's default.
ENV PORT=10000
EXPOSE 10000
ENTRYPOINT ["dotnet", "SajiloYatra.Api.dll"]
