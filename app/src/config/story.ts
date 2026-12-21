/**
 * SAISON-GESCHICHTEN
 * Jede Saison erzählt in fünf Kapiteln, wie du ihren Boss besiegst.
 * Ein Kapitel öffnet sich, wenn die Saison diese Stufe erreicht hat.
 */
export const STORY_STAGES = [1, 3, 5, 8, 10] as const

export const STORIES: Record<string, readonly string[]> = {
  frost: [
    'Der Winter kam früh. In der Schmiede am Gletscherrand ist das Feuer fast erloschen, und das Eisen wird nicht mehr warm.',
    'Du bringst die ersten Kohlen. Der Schmied nickt nur. In der Ferne knirscht etwas Großes über das Eis.',
    'Halbzeit. Dein Hammer klingt jetzt im gleichen Takt wie dein Atem. Der Frostriese zögert vor der Schmiedetür.',
    'Der Riese fordert dich heraus. Du bist nicht schneller als er, aber du bist jeden Tag gekommen. Das zählt mehr.',
    'Das Eis bricht. Der Frostriese setzt sich still ans Feuer. Der Schmied reicht dir ein Stück Eisen, noch warm.',
  ],
  ember: [
    'Tief im Berg schläft ein Funke. Er wartet seit Jahrhunderten darauf, dass jemand Geduld mitbringt.',
    'Du lernst, kleine Flammen zu hüten. Wer zu viel will, löscht sie. Wer zu wenig will, auch.',
    'Der Berg grollt freundlich. Du spürst, wie aus Funken ein gleichmäßiges Glühen wird.',
    'Der Aschefürst erhebt sich aus der Glut. Er will nicht kämpfen, er will wissen, ob du bleibst.',
    'Du bleibst. Der Fürst zerfällt zu warmer Asche, und der Funke gehört dir.',
  ],
  storm: [
    'Am Horizont stehen schwarze Wolken. Das Dorf schließt die Läden. Du schnürst die Schuhe.',
    'Der erste Wind zerrt an dir. Du stellst die Füße breiter und gehst weiter. Stehen bleiben ist auch eine Kunst.',
    'Mitten im Sturm findest du eine Ruhe, die du vorher nicht kanntest. Blitze lassen dich nicht mehr zucken.',
    'Die Gewitterkönigin schreitet über die Hügel. Jeder ihrer Schritte donnert. Du atmest ruhig weiter.',
    'Sie senkt den Blick und lässt den Himmel aufreißen. Die Sonne kehrt zurück, und du hast es getan.',
  ],
  deep: [
    'Die Taucherglocke sinkt. Unten ist es still, kalt und viel größer, als du dachtest.',
    'Mit jedem Meter wird dein Atem ruhiger. Hier unten zählt nur, was du gleichmäßig durchhältst.',
    'Leuchtende Fische begleiten dich. Sie zeigen dir den Weg zu einer alten Ruine, tief im Dunkel.',
    'Der Leviathan öffnet ein Auge, groß wie ein Fenster. Er prüft, ob du Eile mit Stärke verwechselst.',
    'Du bleibst ruhig. Der Leviathan taucht ab und lässt dir eine Perle zurück. Oben wartet das Licht.',
  ],
  dune: [
    'Die Karawane bricht bei Sonnenaufgang auf. Du trägst Wasser und einen Plan. Mehr braucht es nicht.',
    'Schritt für Schritt durch den Sand. Der Horizont rückt nicht näher, aber deine Spur wird länger.',
    'Mittagshitze. Du ruhst im Schatten eines Felsens und gehst weiter, wenn die Sonne sinkt. Klug, nicht langsam.',
    'Aus dem Sand erhebt sich der Sandkoloss. Er besteht aus allem, was andere aufgegeben haben.',
    'Du gehst durch ihn hindurch, Schritt für Schritt. Hinter dir fällt er in sich zusammen. Vor dir liegt die Oase.',
  ],
  star: [
    'Nachts ist der Himmel nah. Ein Pfad aus Licht führt hinauf, wenn man weiß, wo man den Fuß hinsetzt.',
    'Die ersten Stufen sind die schwersten. Danach trägt dich der Rhythmus, den du dir selbst gebaut hast.',
    'Du bist höher, als du je warst. Unten werden die Lichter der Stadt klein. Du bist nicht müde, nur wach.',
    'Der Sternenschlucker verdunkelt den Pfad. Alles, was du kennst, sind deine Schritte. Du gehst sie weiter.',
    'Er verschwindet, und die Sterne kehren zurück, heller als zuvor. Du streckst die Hand aus und greifst nach oben.',
  ],
}
