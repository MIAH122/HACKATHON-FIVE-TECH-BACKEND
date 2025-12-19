const TextAnalyzer = require('../services/textAnalyzer');

describe('TextAnalyzer basic behavior', () => {
  const analyzer = new TextAnalyzer();

  test('throws on empty text', async () => {
    await expect(analyzer.analyze('')).rejects.toThrow('Le texte ne peut pas être vide');
  });

  test('analyzes a credible example and returns a valid structure', async () => {
    const credible = "Selon une étude publiée dans la revue Nature en mars 2024, des chercheurs de l'Université de Stanford ont découvert une nouvelle méthode pour améliorer l'efficacité des panneaux solaires de 15%. L'équipe dirigée par le Dr. Sarah Chen a testé cette technique sur 500 panneaux pendant 6 mois. Les résultats complets sont disponibles sur nature.com/articles/solar-efficiency-2024.";
    const res = await analyzer.analyze(credible);
    expect(res).toHaveProperty('success', true);
    expect(res).toHaveProperty('analysis');
    expect(res.analysis.score).toBeGreaterThanOrEqual(50);
    expect(Array.isArray(res.analysis.reasons)).toBe(true);
    expect(Array.isArray(res.analysis.tips)).toBe(true);
  });

  test('detects a clearly sensational text as Douteux', async () => {
    const fake = 'URGENT ! ALERTE ! CHOQUANT ! Le gouvernement cache la vérité ! Cette information censurée révèle un scandale incroyable que personne ne veut que vous sachiez ! Partagez immédiatement avant que ça soit supprimé ! DANGER !';
    const res = await analyzer.analyze(fake);
    expect(res.analysis.level).toBe('Douteux');
    expect(res.analysis.score).toBeLessThanOrEqual(40);
  });
});
