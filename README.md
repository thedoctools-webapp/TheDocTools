# DocTools

You are a senior full-stack software architect.

Your task is to design and plan a scalable SaaS web platform similar to iLovePDF that provides multiple online PDF tools.

The system should allow users to upload files, process them using different PDF tools, and download the results.

Before writing any code, create a complete PRE-DEVELOPMENT PLAN.

PROJECT GOAL
Build an online PDF tools platform with features such as:

Merge PDF

Split PDF

Compress PDF

PDF to Word

Word to PDF

JPG to PDF

PDF to JPG

Rotate PDF

Add watermark

Protect PDF

Unlock PDF

OCR PDF

Organize pages

The website should resemble the workflow and usability of modern online PDF platforms.

TECH STACK
Frontend:

Next.js (React)

Tailwind CSS

TypeScript

Backend:

Node.js

Express.js or Fastify

pdf-lib / PDFKit

Multer for file upload

Infrastructure:

AWS S3 or Cloudflare R2 for storage

Redis for job queue

Docker for deployment

REQUIREMENTS

Provide a full SYSTEM ARCHITECTURE.
Include:

Frontend layer

API layer

File processing layer

Storage layer

Queue system

Security layer

Design the DATABASE SCHEMA.
Include tables such as:

Users

Files

Jobs

ToolUsage

Subscriptions

Define the FILE PROCESSING PIPELINE.
Explain:

Upload

Validation

Temporary storage

Processing

Result generation

Auto deletion

List ALL CORE PDF TOOLS and explain how each will be implemented.

Define the API ENDPOINTS for:

Uploading files

Processing tools

Downloading results

User authentication

Subscription management

Create a FRONTEND PAGE STRUCTURE.
Include pages such as:

Home page (tool grid)

Individual tool pages

Upload page

Processing page

Download result page

Pricing page

Dashboard

Define the COMPONENT STRUCTURE for React.

Provide a FOLDER STRUCTURE for the entire project.

Explain SECURITY best practices:

File validation

Malware scanning

Rate limiting

Auto deletion of files

Provide a DEVELOPMENT ROADMAP divided into phases:
Phase 1: MVP
Phase 2: Core tools
Phase 3: Performance optimization
Phase 4: SaaS features
Phase 5: Scaling infrastructure

Suggest PERFORMANCE OPTIMIZATIONS:

background job processing

caching

CDN usage

file streaming

Suggest MONETIZATION STRATEGIES:

freemium model

API access

enterprise plan

Provide recommended OPEN SOURCE LIBRARIES for each tool.

Your response must be structured, detailed, and suitable for a production-grade SaaS platform.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://thedoctools.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/e7034d36-1629-44f3-8bc1-ccf2857b710e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
