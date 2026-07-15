#!/bin/bash
set -e

# Удаляем старый .git, чтобы начать с чистого листа (опционально)
rm -rf .git

echo "🔧 Инициализация Git-репозитория..."
git init
git checkout -b main

echo "📝 Создание .gitignore..."
cat > .gitignore <<EOF
node_modules/
dist/
.env
.env.local
.env.*.local
*.env
*.log
npm-debug.log*
yarn-debug.log*
yarn-error.log*
.DS_Store
Thumbs.db
.vscode/
.idea/
*.swp
*.swo
*.db
*.db-journal
docker-compose.override.yml
EOF

git add .gitignore
git commit -m "chore: add .gitignore"

# Функция для создания feature-ветки, коммита и слияния
create_feature() {
  local branch_name=$1
  local files=$2
  local message=$3

  echo "🌿 Создание ветки $branch_name..."
  git checkout -b "$branch_name" main
  git add $files
  # Проверяем, есть ли изменения для коммита
  if git diff --cached --quiet; then
    echo "⚠️ Нет изменений для $branch_name, пропускаем коммит"
  else
    git commit -m "$message"
  fi
  git checkout main
  git merge --no-ff "$branch_name" -m "Merge $branch_name"
  git branch -d "$branch_name"
}

# Создаём ветки для каждой фичи
create_feature "feature/database" "prisma/" "feat: add Prisma schema and migrations"
create_feature "feature/prisma-module" "src/prisma/" "feat: add Prisma module and service"
create_feature "feature/health" "src/health/" "feat: add health controller"
create_feature "feature/events" "src/events/" "feat: add event publisher interface and service"
create_feature "feature/auth" "src/auth/" "feat: add auth guard and require-action decorator"
create_feature "feature/approval-request" "src/approval-request/" "feat: add approval-request module"
create_feature "feature/app-main" "src/app.module.ts src/main.ts" "feat: add AppModule and bootstrap"
create_feature "feature/tests" "test/" "test: add e2e tests and setup"
create_feature "feature/docker" "Dockerfile docker-compose.yml .dockerignore" "chore: add Docker configuration"
create_feature "feature/configs" "nest-cli.json tsconfig.json package.json package-lock.json" "chore: add config files"
create_feature "feature/docs" "README.md" "docs: add README"

echo "✅ Готово! Все ветки слиты в main."
echo "📌 Если нужно отправить в удалённый репозиторий:"
echo "   git remote add origin <url>"
echo "   git push -u origin main"