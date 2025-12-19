const axios = require('axios');

// Mots qui indiquent souvent des fausses infos ou du sensationnalisme
const ALARMING_WORDS = [
  'choquant', 'incroyable', 'urgent', 'scandale', 'révélation',
  'complot', 'caché', 'censuré', 'interdit', 'secret',
  'danger', 'alerte', 'attention', 'immédiatement', 'catastrophe',
  'inimaginable', 'personne', 'jamais', 'toujours', 'absolument',
  'miracle', 'magique', 'révolutionnaire', 'extraordinaire'
];

// Mots qui indiquent de la crédibilité
const CREDIBILITY_WORDS = [
  'étude', 'recherche', 'selon', 'rapport', 'analyse',
  'expert', 'scientifique', 'université', 'publié', 'données',
  'professeur', 'docteur', 'institut', 'laboratoire', 'enquête',
  'statistique', 'mesure', 'observation', 'résultat', 'conclusion'
];

// Mots émotionnels forts
const EMOTIONAL_WORDS = [
  'horrible', 'terrible', 'catastrophique', 'magnifique', 'parfait',
  'génial', 'nul', 'super', 'incroyable', 'extraordinaire',
  'affreux', 'merveilleux', 'fantastique'
];

// Sources fiables connues
const RELIABLE_SOURCES = [
  'reuters', 'afp', 'lemonde', 'lefigaro', 'liberation',
  'france24', 'bbc', 'cnn', 'nature', 'science',
  'who', 'oms', 'unesco', 'gouvernement', 'ministère',
  'university', 'université', 'inserm', 'cnrs', 'inria'
];

class TextAnalyzer {
  
  constructor() {
    // Si TEXTRAZOR_API_KEY est défini, on activera le mode hybride (local + API)
    this.apiKey = process.env.TEXTRAZOR_API_KEY || null;
  }
  
  // Détecter des entités simples (noms propres, organisations)
  detectEntities(text) {
    const entities = [];
    
    // Détecter les mots qui commencent par une majuscule (noms propres)
    const words = text.split(/\s+/);
    const capitalizedWords = words.filter(word => {
      // Vérifier si le mot commence par une majuscule et a plus de 3 caractères
      if (word.length <= 3) return false;
      
      const firstChar = word.charAt(0);
      // Vérifier si c'est une lettre majuscule (incluant les accents)
      return firstChar === firstChar.toUpperCase() && 
             firstChar !== firstChar.toLowerCase() &&
             /[A-ZÀ-Ÿ]/.test(firstChar);
    });
    
    // Retirer les doublons et prendre les 5 premiers
    const uniqueEntities = [...new Set(capitalizedWords)];
    return uniqueEntities.slice(0, 5);
  }

  // Détecter le sentiment général
  analyzeSentiment(text) {
    const textLower = text.toLowerCase();
    let emotionalCount = 0;
    
    EMOTIONAL_WORDS.forEach(word => {
      // Utiliser une expression régulière pour compter les occurrences
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      const matches = textLower.match(regex);
      if (matches) {
        emotionalCount += matches.length;
      }
    });
    
    // Score entre -1 et 1 (normalisé par 20)
    return Math.min(emotionalCount / 20, 1);
  }

  // Détecter des thèmes principaux
  detectTopics(text) {
    const textLower = text.toLowerCase();
    const topics = [];
    
    // Thèmes basés sur des mots-clés
    const themeKeywords = {
      'Santé': ['santé', 'médical', 'maladie', 'patient', 'traitement', 'vaccin'],
      'Science': ['scientifique', 'recherche', 'étude', 'expérience', 'découverte'],
      'Politique': ['gouvernement', 'président', 'ministre', 'élection', 'politique'],
      'Économie': ['économie', 'finance', 'marché', 'entreprise', 'croissance'],
      'Technologie': ['technologie', 'numérique', 'internet', 'application', 'ia'],
      'Environnement': ['climat', 'environnement', 'écologie', 'pollution', 'nature']
    };
    
    Object.entries(themeKeywords).forEach(([theme, keywords]) => {
      let matchCount = 0;
      keywords.forEach(kw => {
        const regex = new RegExp(`\\b${kw}\\b`, 'i');
        if (regex.test(textLower)) {
          matchCount++;
        }
      });
      if (matchCount >= 2) {
        topics.push(theme);
      }
    });
    
    return topics.slice(0, 3);
  }

  calculateCredibilityScore(text) {
    let score = 50; // Score de base
    const textLower = text.toLowerCase();
    const reasons = [];
    const tips = [];

    // 1. Vérifier la longueur du texte
    if (text.length < 100) {
      score -= 15;
      reasons.push('Le texte est très court, ce qui rend difficile la vérification');
      tips.push('Recherchez des sources plus détaillées avec plus d\'informations');
    } else if (text.length > 500) {
      score += 10;
      reasons.push('Le texte est suffisamment détaillé');
    }

    // 2. Détecter les mots alarmistes
    let alarmingCount = 0;
    ALARMING_WORDS.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      const matches = textLower.match(regex);
      if (matches) {
        alarmingCount += matches.length;
      }
    });
    
    if (alarmingCount > 3) {
      score -= 25;
      reasons.push(`Contient beaucoup de mots sensationnalistes (${alarmingCount} détectés)`);
      tips.push('Méfiez-vous des titres trop alarmistes ou émotionnels');
    } else if (alarmingCount > 0) {
      score -= 10;
      reasons.push(`Contient quelques mots sensationnalistes (${alarmingCount})`);
    }

    // 3. Détecter les mots de crédibilité
    let credibilityCount = 0;
    CREDIBILITY_WORDS.forEach(word => {
      const regex = new RegExp(`\\b${word}\\b`, 'gi');
      const matches = textLower.match(regex);
      if (matches) {
        credibilityCount += matches.length;
      }
    });
    
    if (credibilityCount > 3) {
      score += 20;
      reasons.push(`Mentionne des sources ou recherches (${credibilityCount} références)`);
    } else if (credibilityCount > 0) {
      score += 10;
      reasons.push(`Contient des éléments de crédibilité (${credibilityCount})`);
    }

    // 4. Analyser les entités (noms propres)
    const entities = this.detectEntities(text);
    if (entities.length > 2) {
      score += 10;
      reasons.push('Mentionne des entités spécifiques (personnes, organisations)');
    }

    // 5. Analyser le sentiment émotionnel
    const sentimentScore = this.analyzeSentiment(text);
    if (sentimentScore > 0.5) {
      score -= 15;
      reasons.push('Le ton est très émotionnel, ce qui peut biaiser l\'information');
      tips.push('Cherchez des sources avec un ton plus neutre et factuel');
    }

    // 6. Vérifier les URL ou sources
    const hasUrl = /https?:\/\/[^\s]+/.test(text);
    const mentionsSources = /selon|d'après|cite|source|rapport|étude de/i.test(text);
    
    if (hasUrl) {
      score += 15;
      reasons.push('Contient des liens vers des sources');
      
      // Bonus si source fiable
      let hasReliableSource = false;
      RELIABLE_SOURCES.forEach(source => {
        if (textLower.includes(source)) {
          hasReliableSource = true;
        }
      });
      
      if (hasReliableSource) {
        score += 10;
        reasons.push('Cite une source reconnue comme fiable');
      }
      
      tips.push('Vérifiez la fiabilité des sites web mentionnés');
    } else if (mentionsSources) {
      score += 8;
      reasons.push('Mentionne des sources (mais sans lien direct)');
      tips.push('Recherchez les sources mentionnées pour vérifier leur existence');
    } else {
      score -= 15;
      reasons.push('Aucune source ou référence n\'est mentionnée');
      tips.push('Une information fiable doit toujours citer ses sources');
    }

    // 7. Détecter les majuscules excessives (CRIS)
    const upperCaseWords = text.match(/[A-ZÀ-Ÿ]{4,}/g);
    if (upperCaseWords && upperCaseWords.length > 2) {
      score -= 10;
      reasons.push('Usage excessif de majuscules (signe de sensationnalisme)');
      tips.push('Les sources fiables n\'utilisent pas de majuscules pour attirer l\'attention');
    }

    // 8. Détecter les points d'exclamation excessifs
    const exclamationCount = (text.match(/!/g) || []).length;
    if (exclamationCount > 3) {
      score -= 10;
      reasons.push('Nombreux points d\'exclamation (ton trop émotionnel)');
    }

    // 9. Vérifier la présence de dates
    const hasDate = /\d{4}|\d{1,2}\/\d{1,2}\/\d{2,4}|janvier|février|mars|avril|mai|juin|juillet|août|septembre|octobre|novembre|décembre/i.test(text);
    if (hasDate) {
      score += 5;
      reasons.push('Mentionne une date ou période précise');
    } else {
      tips.push('Vérifiez la date de publication de l\'information');
    }

    // 10. Vérifier les chiffres/statistiques
    const hasNumbers = /\d+%|\d+\s*(millions?|milliards?|pour\s*cent)/i.test(text);
    if (hasNumbers) {
      score += 8;
      reasons.push('Contient des données chiffrées précises');
      tips.push('Vérifiez l\'origine des statistiques mentionnées');
    }

    // Limiter le score entre 0 et 100
    score = Math.max(0, Math.min(100, Math.round(score)));

    // Déterminer le niveau de confiance
    let level, color, emoji;
    if (score >= 70) {
      level = 'Crédible';
      color = 'green';
      emoji = '🟢';
    } else if (score >= 40) {
      level = 'À vérifier';
      color = 'yellow';
      emoji = '🟡';
    } else {
      level = 'Douteux';
      color = 'red';
      emoji = '🔴';
    }

    // Ajouter des conseils généraux
    const generalTips = [
      'Comparez avec d\'autres sources d\'information reconnues',
      'Vérifiez la date de publication de l\'information',
      'Recherchez l\'auteur ou la source originale',
      'Utilisez des sites de fact-checking reconnus'
    ];
    
    // Fusionner les tips et enlever les doublons
    const allTips = [...tips, ...generalTips];
    const uniqueTips = [...new Set(allTips)];

    // Détecter les thèmes
    const topics = this.detectTopics(text);

    return {
      score,
      level,
      color,
      emoji,
      reasons,
      tips: uniqueTips,
      entities: entities,
      topics: topics
    };
  }

  async analyze(text) {
    if (!text || text.trim().length === 0) {
      throw new Error('Le texte ne peut pas être vide');
    }

    // 1) Calcul de base : notre logique locale (rapide, toujours dispo)
    let analysis = this.calculateCredibilityScore(text);

    // 2) Si une clé TextRazor est configurée, on enrichit avec une vraie API NLP
    if (this.apiKey) {
      try {
        const params = new URLSearchParams();
        params.append('text', text);
        params.append('extractors', 'entities,topics,sentiment,words');

        const response = await axios.post(
          'https://api.textrazor.com/',
          params,
          {
            headers: {
              'x-textrazor-key': this.apiKey,
              'Content-Type': 'application/x-www-form-urlencoded'
            },
            timeout: 8000
          }
        );

        const data = response.data;
        const apiResponse = data && data.response ? data.response : null;

        if (apiResponse) {
          const apiEntities = Array.isArray(apiResponse.entities) ? apiResponse.entities : [];
          const apiTopics = Array.isArray(apiResponse.topics) ? apiResponse.topics : [];

          // Plus il y a d'entités / topics reconnus, plus le texte est riche → petit boost de score
          const richnessBoost = Math.min(apiEntities.length * 1.5 + apiTopics.length * 2, 15);
          analysis.score = Math.min(100, analysis.score + richnessBoost);

          if (apiTopics.length > 0) {
            const topTopics = apiTopics
              .filter(topic => topic.score !== undefined)
              .sort((a, b) => b.score - a.score)
              .slice(0, 3)
              .map(t => t.label || t.topic)
              .filter(Boolean);

            // Fusionner les topics existants avec les nouveaux
            const existingTopics = new Set(analysis.topics || []);
            topTopics.forEach(topic => existingTopics.add(topic));
            analysis.topics = Array.from(existingTopics);
          }

          analysis.reasons.push('Analyse enrichie par une API d\'IA (TextRazor) qui détecte entités et thèmes.');
        }
      } catch (error) {
        // Si l'API tombe ou que la clé est mauvaise, on reste en mode local
        console.error('Erreur TextRazor, utilisation du mode local uniquement:', error.message);
        // Ajouter une raison pour indiquer que l'analyse externe a échoué
        analysis.reasons.push('Analyse locale uniquement (API externe temporairement indisponible)');
      }
    }

    return {
      success: true,
      analysis,
      timestamp: new Date().toISOString(),
      mode: this.apiKey ? 'hybrid' : 'local'
    };
  }
}

module.exports = TextAnalyzer;