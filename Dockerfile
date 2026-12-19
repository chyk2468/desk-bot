FROM node:24-alpine
WORKDIR /app
COPY . .
RUN mkdir data && chown node data
USER node
ENV DESK_BOT_DOCKER=1
# 4747 is for this laptop only, 4748 is for the phone.
EXPOSE 4747 4748
CMD ["node", "server.js"]
