CREATE TABLE IF NOT EXISTS iscritti (email TEXT PRIMARY KEY, piano TEXT NOT NULL, alfa_dal TEXT NOT NULL, alfa_fino TEXT NOT NULL, creato TEXT NOT NULL, ultimo TEXT NOT NULL, versione TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS aperture (giorno TEXT NOT NULL, versione TEXT NOT NULL, tipo TEXT NOT NULL, quante INTEGER NOT NULL, PRIMARY KEY (giorno, versione, tipo));
