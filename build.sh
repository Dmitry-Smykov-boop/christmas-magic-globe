#!/bin/bash
# Скрипт упаковки ULTIMATE EDITION (без node_modules, dist, test-output)
# Запускать из корня проекта: bash build.sh или .\build.sh в PowerShell

set -e

# Название архива и временная директория
ARCHIVE_NAME="christmas-magic-globe-ultimate-v2.0.zip"
TEMP_DIR="$(mktemp -d)"

# Копируем исходники (без мусора)
echo "📦 Упаковка файлов в $ARCHIVE_NAME..."

mkdir -p "$TEMP_DIR/christmas-magic-globe"

# Основные файлы
cp -r src "$TEMP_DIR/christmas-magic-globe/"
cp -r public "$TEMP_DIR/christmas-magic-globe/"
cp -r scripts "$TEMP_DIR/christmas-magic-globe/"
cp index.html "$TEMP_DIR/christmas-magic-globe/"
cp package.json "$TEMP_DIR/christmas-magic-globe/"
cp package-lock.json "$TEMP_DIR/christmas-magic-globe/" 2>/dev/null || true
cp vite.config.js "$TEMP_DIR/christmas-magic-globe/"
cp render.yaml "$TEMP_DIR/christmas-magic-globe/"
cp README.md "$TEMP_DIR/christmas-magic-globe/"
cp LICENSE "$TEMP_DIR/christmas-magic-globe/" 2>/dev/null || true

# Удаляем node_modules из копии, если есть
echo "🧹 Очистка временных файлов..."
rm -rf "$TEMP_DIR/christmas-magic-globe/node_modules"
rm -rf "$TEMP_DIR/christmas-magic-globe/dist"
rm -rf "$TEMP_DIR/christmas-magic-globe/test-output"

# Создаём ZIP
echo "🗜️  Сжатие в ZIP..."
cd "$TEMP_DIR"
zip -r "$OLDPWD/$ARCHIVE_NAME" christmas-magic-globe -x "*.DS_Store" -x "*.git*"

# Очистка
rm -rf "$TEMP_DIR"

echo "✅ Готово: $ARCHIVE_NAME"
ls -lh "$ARCHIVE_NAME"
echo ""
echo "📄 Размещение: $(realpath $ARCHIVE_NAME)"
echo "📦 Размер: $(du -h "$ARCHIVE_NAME" | cut -f1)"
