const ip = require('ip');
const { URL } = require('url');
const axios = require('axios');
const cheerio = require('cheerio');
const TextAnalyzer = require('./textAnalyzer');

class URLAnalyzer {
  constructor() {
    // User-Agent plus récent et réaliste
    this.userAgent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";
    this.timeout = 15000; // 15 seconds in ms
    this.maxBytes = 2_000_000; // 2MB max download
    this.textAnalyzer = new TextAnalyzer();
  }

  isYouTubeUrl(url) {
    const youtubePatterns = [
      /youtube\.com\/watch\?v=/i,
      /youtu\.be\//i,
      /youtube\.com\/embed\//i,
      /youtube\.com\/shorts\//i,
    ];
    return youtubePatterns.some(pattern => pattern.test(url));
  }

  extractYouTubeId(url) {
    const patterns = [
      /youtube\.com\/watch\?v=([a-zA-Z0-9_-]+)/i,
      /youtu\.be\/([a-zA-Z0-9_-]+)/i,
      /youtube\.com\/embed\/([a-zA-Z0-9_-]+)/i,
      /youtube\.com\/shorts\/([a-zA-Z0-9_-]+)/i,
    ];
    
    for (const pattern of patterns) {
      const match = url.match(pattern);
      if (match) {
        return match[1];
      }
    }
    return null;
  }

  _isDisallowedHost(hostname) {
    if (!hostname) return true;
    
    const host = hostname.trim().toLowerCase();
    const disallowedHosts = ["localhost", "127.0.0.1", "0.0.0.0", "::1"];
    
    if (disallowedHosts.includes(host)) {
      return true;
    }

    // Vérifier si c'est une adresse IP privée
    try {
      // Vérifier si c'est une adresse IP
      if (ip.isV4Format(host) || ip.isV6Format(host)) {
        const isPrivate = ip.isPrivate(host) || 
                         ip.isLoopback(host) || 
                         (ip.isV4Format(host) && host.startsWith('169.254.')) || // link-local
                         host.startsWith('fe80:') || // IPv6 link-local
                         host === '::1';
        
        return isPrivate;
      }
      // Si ce n'est pas une IP, c'est probablement un nom de domaine
      // On autorise les noms de domaine publics
      return false;
    } catch (error) {
      // En cas d'erreur, on autorise (mieux vaut être permissif que bloquer tout)
      // La validation de l'URL se fera lors de la tentative de connexion
      return false;
    }
  }

  async _downloadLimited(url, headers) {
    try {
      const response = await axios({
        method: 'GET',
        url,
        headers,
        timeout: this.timeout,
        maxRedirects: 5,
        responseType: 'stream',
        maxContentLength: this.maxBytes,
      });

      const contentChunks = [];
      let totalBytes = 0;
      
      // Vérifier le code de statut HTTP avant de traiter le contenu
      if (response.status === 403) {
        response.data.destroy();
        return {
          success: false,
          error: "Accès refusé (403) : Le site web bloque les requêtes automatisées. Certains sites protègent leur contenu contre l'accès automatisé."
        };
      } else if (response.status === 404) {
        response.data.destroy();
        return {
          success: false,
          error: "Page non trouvée (404) : L'URL demandée n'existe pas ou a été déplacée."
        };
      } else if (response.status === 401) {
        response.data.destroy();
        return {
          success: false,
          error: "Non autorisé (401) : L'accès à cette page nécessite une authentification."
        };
      } else if (response.status === 429) {
        response.data.destroy();
        return {
          success: false,
          error: "Trop de requêtes (429) : Le site limite le nombre de requêtes. Veuillez réessayer plus tard."
        };
      } else if (response.status >= 500) {
        response.data.destroy();
        return {
          success: false,
          error: `Erreur serveur (${response.status}) : Le site web rencontre des problèmes techniques.`
        };
      } else if (response.status >= 400) {
        response.data.destroy();
        return {
          success: false,
          error: `Erreur HTTP ${response.status} : ${response.statusText || 'Erreur client'}`
        };
      }

      return new Promise((resolve, reject) => {
        response.data.on('data', (chunk) => {
          contentChunks.push(chunk);
          totalBytes += chunk.length;
          
          if (totalBytes > this.maxBytes) {
            response.data.destroy();
            resolve({
              success: false,
              error: `Page trop lourde (> ${this.maxBytes / 1_000_000} MB).`
            });
          }
        });

        response.data.on('end', () => {
          resolve({
            success: true,
            statusCode: response.status,
            contentType: response.headers['content-type'] || '',
            url: response.request.res.responseUrl || url,
            content: Buffer.concat(contentChunks)
          });
        });

        response.data.on('error', (error) => {
          reject({
            success: false,
            error: `Erreur de téléchargement: ${error.message}`
          });
        });
      });
    } catch (error) {
      // Gérer les erreurs HTTP spécifiques
      if (error.response) {
        const status = error.response.status;
        const statusText = error.response.statusText || '';
        
        if (status === 403) {
          return {
            success: false,
            error: "Accès refusé (403) : Le site web bloque les requêtes automatisées. Certains sites protègent leur contenu contre l'accès automatisé."
          };
        } else if (status === 404) {
          return {
            success: false,
            error: "Page non trouvée (404) : L'URL demandée n'existe pas ou a été déplacée."
          };
        } else if (status === 401) {
          return {
            success: false,
            error: "Non autorisé (401) : L'accès à cette page nécessite une authentification."
          };
        } else if (status === 429) {
          return {
            success: false,
            error: "Trop de requêtes (429) : Le site limite le nombre de requêtes. Veuillez réessayer plus tard."
          };
        } else if (status >= 500) {
          return {
            success: false,
            error: `Erreur serveur (${status}) : Le site web rencontre des problèmes techniques.`
          };
        } else {
          return {
            success: false,
            error: `Erreur HTTP ${status}${statusText ? ' : ' + statusText : ''}`
          };
        }
      }
      
      // Gérer les erreurs de timeout
      if (error.code === 'ECONNABORTED') {
        return {
          success: false,
          error: "Timeout: la page a pris trop de temps à répondre"
        };
      }
      
      // Gérer les erreurs de connexion
      if (error.code === 'ENOTFOUND' || error.code === 'ECONNREFUSED') {
        return {
          success: false,
          error: `Impossible de se connecter au site : ${error.message}`
        };
      }
      
      // Erreur générique
      return {
        success: false,
        error: `Erreur réseau: ${error.message || 'Erreur inconnue'}`
      };
    }
  }

  async _youtubeOEmbed(videoId) {
    const watchUrl = `https://www.youtube.com/watch?v=${videoId}`;
    try {
      const response = await axios.get('https://www.youtube.com/oembed', {
        params: {
          url: watchUrl,
          format: 'json'
        },
        headers: { 'User-Agent': this.userAgent },
        timeout: this.timeout
      });

      const data = response.data;
      const title = (data.title || '').trim();
      const author = (data.author_name || '').trim();
      const provider = (data.provider_name || 'YouTube').trim();
      const content = `${title}\n\nChaîne: ${author}\nPlateforme: ${provider}\nURL: ${watchUrl}`.trim();

      return {
        success: true,
        type: 'youtube_metadata',
        url: watchUrl,
        title,
        description: '',
        content,
        author_name: author,
        thumbnail_url: data.thumbnail_url
      };
    } catch (error) {
      return {
        success: false,
        error: `Impossible de lire les métadonnées YouTube: ${error.message}`
      };
    }
  }

  async getYouTubeTranscript(videoId) {
    // Note: youtube-transcript-api n'existe pas en Node.js
    // On pourrait utiliser une alternative comme yt-dlp ou youtubei.js
    // Pour l'instant, on utilise seulement oEmbed comme fallback
    
    // 1) Essayons d'abord oEmbed
    const oembed = await this._youtubeOEmbed(videoId);
    if (oembed.success) {
      return oembed;
    }

    // 2) Essayons l'API YouTube Data si une clé est disponible
    const apiKey = process.env.YOUTUBE_API_KEY;
    if (apiKey) {
      const apiResult = await this._getYouTubeDataAPI(videoId, apiKey);
      if (apiResult.success) {
        apiResult.url = `https://www.youtube.com/watch?v=${videoId}`;
        return apiResult;
      }
    }

    // 3) Fallback: scraping
    const metadata = await this._getYouTubeMetadata(videoId);
    if (metadata.success) {
      metadata.url = `https://www.youtube.com/watch?v=${videoId}`;
    }
    return metadata;
  }

  async _getYouTubeDataAPI(videoId, apiKey) {
    try {
      const url = 'https://www.googleapis.com/youtube/v3/videos';
      const params = {
        id: videoId,
        key: apiKey,
        part: 'snippet,contentDetails'
      };

      const response = await axios.get(url, { params, timeout: this.timeout });
      const data = response.data;

      if (data.items && data.items.length > 0) {
        const item = data.items[0];
        const snippet = item.snippet || {};
        const title = snippet.title || '';
        const description = snippet.description || '';
        const content = `${title}\n\n${description}`;

        return {
          success: true,
          content,
          type: 'youtube_metadata',
          title,
          description
        };
      }
      return { success: false, error: "Vidéo non trouvée" };
    } catch (error) {
      return {
        success: false,
        error: `Erreur API YouTube: ${error.message}`
      };
    }
  }

  async _getYouTubeMetadata(videoId) {
    try {
      const url = `https://www.youtube.com/watch?v=${videoId}`;
      const response = await axios.get(url, {
        headers: { 'User-Agent': this.userAgent },
        timeout: this.timeout
      });

      const $ = cheerio.load(response.data);
      
      // Extraire le titre
      const titleTag = $('meta[property="og:title"]');
      const title = titleTag.attr('content') || '';
      
      // Extraire la description
      const descTag = $('meta[property="og:description"]');
      const description = descTag.attr('content') || '';
      
      // Extraire les mots-clés
      const keywordsTag = $('meta[name="keywords"]');
      const keywords = keywordsTag.attr('content') || '';
      
      const content = `${title}\n\n${description}\n\nMots-clés: ${keywords}`;
      
      return {
        success: true,
        content,
        type: 'youtube_metadata',
        title,
        description
      };
    } catch (error) {
      return {
        success: false,
        error: `Erreur lors de la récupération des métadonnées: ${error.message}`
      };
    }
  }

  async extractWebContent(url) {
    try {
      const headers = {
        'User-Agent': this.userAgent,
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
        'Accept-Language': 'fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7',
        'Accept-Encoding': 'gzip, deflate, br',
        'Connection': 'keep-alive',
        'Upgrade-Insecure-Requests': '1',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Cache-Control': 'max-age=0'
      };

      const dl = await this._downloadLimited(url, headers);
      if (!dl.success) {
        return dl;
      }

      // Vérifier le type de contenu
      const contentType = dl.contentType || '';
      const rawBytes = dl.content || Buffer.from('');
      
      if (!contentType.includes('text/html') && 
          !rawBytes.slice(0, 500).toString().toLowerCase().includes('<html')) {
        return {
          success: false,
          error: `Type de contenu non supporté: ${contentType || 'unknown'}`
        };
      }

      const html = rawBytes.toString('utf-8');
      const $ = cheerio.load(html);
      
      // Supprimer les scripts et styles
      $('script, style, nav, footer, header, aside').remove();

      const finalUrl = dl.url || url;
      const parsedUrl = new URL(finalUrl);
      const host = parsedUrl.hostname.toLowerCase();
      const isHttps = parsedUrl.protocol === 'https:';
      
      // Extraire le titre
      let title = '';
      const pageTitle = $('title').text().trim();
      if (pageTitle) {
        title = pageTitle;
      } else {
        const ogTitle = $('meta[property="og:title"]').attr('content');
        if (ogTitle) {
          title = ogTitle.trim();
        }
      }
      
      // Extraire la description meta
      let description = '';
      const metaDesc = $('meta[name="description"], meta[property="og:description"]').first();
      if (metaDesc.length) {
        description = (metaDesc.attr('content') || '').trim();
      }

      // Auteur
      let author = '';
      const authorMeta = $('meta[name*="author" i], meta[property*="author" i]').first();
      if (authorMeta.length) {
        author = (authorMeta.attr('content') || '').trim();
      }
      if (!author) {
        const byline = $('[class*="byline" i], [class*="author" i]').first();
        if (byline.length) {
          author = byline.text().replace(/\s+/g, ' ').trim().substring(0, 120);
        }
      }

      // Date de publication
      let publishedTime = '';
      const dateMeta = $('meta[property*="published_time" i], meta[name*="date" i], meta[name*="pubdate" i]').first();
      if (dateMeta.length) {
        publishedTime = (dateMeta.attr('content') || '').trim();
      }
      if (!publishedTime) {
        const timeTag = $('time').first();
        if (timeTag.length) {
          publishedTime = (timeTag.attr('datetime') || timeTag.text().trim()).substring(0, 80);
        }
      }

      // Compter les liens
      let totalLinks = 0;
      let externalLinks = 0;
      $('a[href]').each((i, element) => {
        let href = $(element).attr('href') || '';
        href = href.trim();
        
        if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('javascript:')) {
          return;
        }
        
        if (href.startsWith('//')) {
          href = 'https:' + href;
        }
        
        if (href.startsWith('http://') || href.startsWith('https://')) {
          totalLinks++;
          try {
            const linkUrl = new URL(href);
            const linkHost = linkUrl.hostname.toLowerCase();
            if (linkHost && host && linkHost !== host) {
              externalLinks++;
            }
          } catch (error) {
            // URL invalide, on ignore
          }
        }
      });

      // Extraire le contenu principal
      let mainContent = '';
      const article = $('article, main, [class*="article" i], [class*="content" i], [class*="post" i]').first();
      
      if (article.length) {
        const paragraphs = article.find('p, h1, h2, h3, h4, h5, h6');
        const contentParts = paragraphs.map((i, el) => $(el).text().trim()).get().filter(text => text);
        mainContent = contentParts.join('\n\n');
      } else {
        // Fallback: tous les paragraphes
        const paragraphs = $('p').slice(0, 20);
        const contentParts = paragraphs.map((i, el) => $(el).text().trim()).get().filter(text => text);
        mainContent = contentParts.join('\n\n');
      }
      
      // Combiner toutes les informations
      let fullContent = `${title}\n\n${description}\n\n${mainContent}`.trim();
      
      // Nettoyage
      fullContent = fullContent.replace(/\r/g, '\n');
      fullContent = fullContent.replace(/[ \t]+/g, ' ');
      fullContent = fullContent.replace(/\n{3,}/g, '\n\n');
      fullContent = fullContent.trim();
      
      if (fullContent.length < 50) {
        return {
          success: false,
          error: "Contenu insuffisant extrait de la page"
        };
      }
      
      return {
        success: true,
        content: fullContent.substring(0, 5000),
        type: 'web_page',
        title,
        description,
        url: finalUrl,
        host,
        is_https: isHttps,
        author,
        published_time: publishedTime,
        total_links: totalLinks,
        external_links: externalLinks,
      };
    } catch (error) {
      return {
        success: false,
        error: `Erreur lors de l'extraction du contenu: ${error.message}`
      };
    }
  }

  async extractContent(url) {
    if (!url || !url.trim()) {
      return { success: false, error: "URL vide" };
    }
    
    url = url.trim();
    
    // Nettoyer l'URL : supprimer les espaces et caractères invisibles
    url = url.replace(/[\s\u200B-\u200D\uFEFF]/g, '');
    
    // Supprimer les guillemets si présents
    url = url.replace(/^["']|["']$/g, '');
    
    // Valider et normaliser l'URL
    if (!url.startsWith('http://') && !url.startsWith('https://')) {
      // Si ça commence par //, ajouter https:
      if (url.startsWith('//')) {
        url = 'https:' + url;
      } else {
        // Sinon, ajouter https://
        url = 'https://' + url;
      }
    }
    
    try {
      const parsed = new URL(url);
      if (!parsed.hostname) {
        return { success: false, error: "URL invalide : hostname manquant" };
      }
      
      // Vérifier que le hostname n'est pas vide après nettoyage
      const hostname = parsed.hostname.trim();
      if (!hostname || hostname.length === 0) {
        return { success: false, error: "URL invalide : hostname vide" };
      }
      
      // Vérifier les hôtes non autorisés (sécurité SSRF)
      if (this._isDisallowedHost(hostname)) {
        return { success: false, error: "URL refusée (hôte non autorisé pour des raisons de sécurité)" };
      }
      
      // Reconstruire l'URL normalisée
      url = parsed.toString();
    } catch (error) {
      // Si l'URL n'est pas valide, essayer de la corriger
      try {
        // Essayer d'ajouter le protocole si manquant
        if (!url.includes('://')) {
          url = 'https://' + url;
          const parsed = new URL(url);
          if (!parsed.hostname) {
            return { success: false, error: `URL invalide : ${error.message}` };
          }
        } else {
          return { success: false, error: `URL invalide : ${error.message}` };
        }
      } catch (retryError) {
        return { success: false, error: `URL invalide : ${error.message}` };
      }
    }
    
    // Détecter le type d'URL et extraire le contenu
    let contentResult;
    if (this.isYouTubeUrl(url)) {
      const videoId = this.extractYouTubeId(url);
      if (!videoId) {
        return { success: false, error: "Impossible d'extraire l'ID de la vidéo YouTube" };
      }
      contentResult = await this.getYouTubeTranscript(videoId);
    } else {
      contentResult = await this.extractWebContent(url);
    }
    
    // Si l'extraction a échoué, retourner l'erreur
    if (!contentResult.success) {
      return contentResult;
    }
    
    // Analyser la crédibilité du contenu extrait
    try {
      const textToAnalyze = contentResult.content || '';
      if (!textToAnalyze || textToAnalyze.trim().length < 50) {
        return {
          success: false,
          error: "Contenu insuffisant pour analyser la crédibilité"
        };
      }
      
      // Enrichir le texte avec les métadonnées de l'URL pour une meilleure analyse
      let enrichedText = textToAnalyze;
      
      // Ajouter des informations sur la source dans le texte analysé
      if (contentResult.title) {
        enrichedText = `${contentResult.title}\n\n${enrichedText}`;
      }
      if (contentResult.host) {
        enrichedText = `${enrichedText}\n\nSource: ${contentResult.host}`;
      }
      if (contentResult.author) {
        enrichedText = `${enrichedText}\n\nAuteur: ${contentResult.author}`;
      }
      
      // Utiliser TextAnalyzer pour analyser la crédibilité
      const analysisResult = await this.textAnalyzer.analyze(enrichedText);
      
      if (!analysisResult.success || !analysisResult.analysis) {
        return {
          success: false,
          error: "Erreur lors de l'analyse de crédibilité"
        };
      }
      
      // Ajuster le score en fonction des métadonnées de l'URL
      let adjustedAnalysis = { ...analysisResult.analysis };
      
      // Bonus pour HTTPS
      if (contentResult.is_https) {
        adjustedAnalysis.score = Math.min(100, adjustedAnalysis.score + 5);
        adjustedAnalysis.reasons.push('Le site utilise HTTPS (connexion sécurisée)');
      } else {
        adjustedAnalysis.score = Math.max(0, adjustedAnalysis.score - 10);
        adjustedAnalysis.reasons.push('Le site n\'utilise pas HTTPS (connexion non sécurisée)');
      }
      
      // Bonus pour les sites avec auteur identifié
      if (contentResult.author) {
        adjustedAnalysis.score = Math.min(100, adjustedAnalysis.score + 5);
        adjustedAnalysis.reasons.push('Auteur identifié sur la page');
      }
      
      // Bonus pour les sites avec date de publication
      if (contentResult.published_time) {
        adjustedAnalysis.score = Math.min(100, adjustedAnalysis.score + 5);
        adjustedAnalysis.reasons.push('Date de publication disponible');
      }
      
      // Ajuster le niveau en fonction du score final
      if (adjustedAnalysis.score >= 70) {
        adjustedAnalysis.level = 'Crédible';
        adjustedAnalysis.color = 'green';
        adjustedAnalysis.emoji = '🟢';
      } else if (adjustedAnalysis.score >= 40) {
        adjustedAnalysis.level = 'À vérifier';
        adjustedAnalysis.color = 'yellow';
        adjustedAnalysis.emoji = '🟡';
      } else {
        adjustedAnalysis.level = 'Douteux';
        adjustedAnalysis.color = 'red';
        adjustedAnalysis.emoji = '🔴';
      }
      
      // Combiner les métadonnées de l'URL avec l'analyse de crédibilité
      return {
        success: true,
        ...contentResult, // Garder les métadonnées (title, url, host, etc.)
        analysis: adjustedAnalysis, // Ajouter l'analyse de crédibilité ajustée
        sourceType: contentResult.type || 'web_page',
        timestamp: new Date().toISOString(),
        mode: analysisResult.mode || 'local'
      };
    } catch (error) {
      console.error('Erreur lors de l\'analyse de crédibilité:', error);
      // Si l'analyse échoue, retourner quand même le contenu extrait
      return {
        success: true,
        ...contentResult,
        analysis: null,
        warning: "Contenu extrait mais analyse de crédibilité échouée"
      };
    }
  }
}

module.exports = URLAnalyzer;