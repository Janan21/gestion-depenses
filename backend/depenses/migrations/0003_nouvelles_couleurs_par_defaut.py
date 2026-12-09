"""
Migration de données : remplace les anciennes couleurs par défaut des catégories
par la nouvelle palette (plus lisible dans les graphiques, y compris pour les daltoniens).
Seules les catégories qui ont encore leur nom ET leur couleur d'origine sont modifiées :
une couleur choisie par l'utilisateur n'est jamais écrasée.
"""
from django.db import migrations

# nom -> (ancienne couleur, nouvelle couleur)
CHANGEMENTS = {
    'Alimentation': ('#22c55e', '#257de0'),
    'Transport': ('#3b82f6', '#f47230'),
    'Logement': ('#f97316', '#00b894'),
    'Santé': ('#ef4444', '#f2a600'),
    'Loisirs': ('#a855f7', '#ee7fac'),
    'Éducation': ('#eab308', '#008a17'),
    'Autres': ('#6b7280', '#6a4ce2'),
}


def appliquer(apps, schema_editor):
    Categorie = apps.get_model('depenses', 'Categorie')
    for nom, (ancienne, nouvelle) in CHANGEMENTS.items():
        Categorie.objects.filter(nom=nom, couleur__iexact=ancienne).update(couleur=nouvelle)


def annuler(apps, schema_editor):
    Categorie = apps.get_model('depenses', 'Categorie')
    for nom, (ancienne, nouvelle) in CHANGEMENTS.items():
        Categorie.objects.filter(nom=nom, couleur__iexact=nouvelle).update(couleur=ancienne)


class Migration(migrations.Migration):

    dependencies = [
        ('depenses', '0002_montant_min_decimal'),
    ]

    operations = [
        migrations.RunPython(appliquer, annuler),
    ]
