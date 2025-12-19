#!/bin/bash

# Script d'initialisation de la base de données EduCheck

echo "🚀 Initialisation de la base de données EduCheck..."

# Vérifier que .env existe
if [ ! -f .env ]; then
  echo "❌ Le fichier .env n'existe pas. Créez-le à partir de .env.example"
  exit 1
fi

# Charger les variables d'environnement
export $(cat .env | grep -v '#' | xargs)

# Vérifier que MySQL est disponible
if ! command -v mysql &> /dev/null; then
  echo "❌ MySQL n'est pas installé ou pas dans le PATH"
  exit 1
fi

echo "📦 Connexion à MySQL..."

# Créer la base de données
mysql -u "$DB_USER" -p"$DB_PASSWORD" -h "$DB_HOST" << EOF
CREATE DATABASE IF NOT EXISTS \`$DB_NAME\`;
USE \`$DB_NAME\`;
EOF

if [ $? -eq 0 ]; then
  echo "✅ Base de données créée ou existante"
else
  echo "❌ Erreur lors de la création de la base de données"
  exit 1
fi

echo "✅ Initialisation terminée!"
echo "📝 Prochaine étape: exécuter 'npm run migrate' pour appliquer les migrations"
