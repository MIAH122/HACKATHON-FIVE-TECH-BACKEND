// migration.js
const db = require('./models');
const bcrypt = require('bcrypt');

async function runMigration() {
  try {
    console.log('🔄 Démarrage des migrations...');
    
    // 1. Vérifier la connexion à la base de données
    await db.sequelize.authenticate();
    console.log('✅ Connexion à la base de données établie');
    
    // 2. Synchroniser les modèles (crée les tables)
    console.log('🔄 Synchronisation des tables...');
    await db.sequelize.sync({ force: false }); // force: false pour ne pas supprimer les données existantes
    
    console.log('✅ Tables synchronisées');
    
    // 3. Vérifier/Créer l'utilisateur admin
    const User = db.User;
    const existingAdmin = await User.findOne({ where: { email: 'admin@educheck.fr' } });
    
    if (!existingAdmin) {
      console.log('👤 Création de l\'utilisateur admin...');
      
      const hashedPassword = await bcrypt.hash('admin123', 10);
      
      await User.create({
        email: 'admin@educheck.fr',
        password_hash: hashedPassword,
        first_name: 'Administrateur',
        last_name: 'EduCheck',
        role: 'admin',
        is_active: true,
        gender: 'Autre',
        birth_date: '2000-01-01'
      });
      
      console.log('✅ Utilisateur admin créé: admin@educheck.fr / admin123');
      console.log('⚠️  IMPORTANT: Changez ce mot de passe après la première connexion!');
    } else {
      console.log('ℹ️  L\'utilisateur admin existe déjà');
    }
    
    // 4. Compter les utilisateurs
    const userCount = await User.count();
    console.log(`📊 Nombre total d'utilisateurs: ${userCount}`);
    
    console.log('🎉 Migration terminée avec succès!');
    process.exit(0);
    
  } catch (error) {
    console.error('❌ Erreur lors de la migration:', error.message);
    console.error('Détails:', error);
    process.exit(1);
  }
}

// Si le script est exécuté directement
if (require.main === module) {
  runMigration();
} 

module.exports = runMigration;