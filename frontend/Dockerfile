FROM node:22-alpine

WORKDIR /app

COPY package.json package-lock.json* ./
RUN npm install

COPY . .

# Frontend port is configurable via FRONTEND_PORT environment variable (default 3000)
ARG FRONTEND_PORT=3000
ENV FRONTEND_PORT=${FRONTEND_PORT}
ENV VITE_PORT=${FRONTEND_PORT}
EXPOSE ${FRONTEND_PORT}

CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "${FRONTEND_PORT}"]
