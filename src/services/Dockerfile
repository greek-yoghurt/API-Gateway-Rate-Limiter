FROM node:24-alpine
WORKDIR /app
# 🚀 Change these lines to pull package files from the parent directory context
COPY ../package*.json ./
RUN npm install
COPY ../ ./
EXPOSE 4001
CMD ["node", "src/services/userService.js"]