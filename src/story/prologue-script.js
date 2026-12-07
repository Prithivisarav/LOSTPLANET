// PROLOGUE — Prisoner 071. All story text lives here, separate from game code.
// Speakers: 071 (you), MERCY (the dying ship's AI), THE WARDEN, LOG, DIRECTORATE.
// A line { do: 'open:cell' } runs a story action instead of showing text.
LP.STORY = LP.STORY || {};
LP.STORY.prologue = {
  intro: [
    'In the year 2291, every inhabited world answers to the Interplanetary Directorate.',
    'Those who question it disappear.',
    'Prisoner 071 questioned it.',
    'The sentence was death. Then the Directorate offered a choice:',
    'the execution chamber — or the Deep Survey, a one-way expedition to dead planets beyond the edge of every map.',
    '071 chose to live.',
    'Six days later, the prison transport IRON MERCY began to fall apart.',
  ],

  scripts: {
    wake: [
      { who: 'MERCY', text: 'Hull breach on decks four through seven. Reactor containment: failing.' },
      { who: 'MERCY', text: 'Crew status: evacuated. Prisoner status: ...not listed as a priority.' },
      { who: '071', text: 'They left us here. Of course they did.' },
      { who: 'MERCY', text: 'Rerouting power from non-essential systems. Cell locks are non-essential.' },
      { do: 'open:cell' },
      { who: 'MERCY', text: 'Prisoner 071, you are outside your cell. Please remain calm while the ship destroys itself.' },
    ],
    drones_warning: [
      { who: 'MERCY', text: 'Warning: the robotic security dogs have lost their command link. They will treat every moving body as an escapee.' },
      { who: '071', text: 'Then I move faster than they do. The shock cuffs will have to do.' },
    ],
    captain_log: [
      { who: 'LOG', text: 'Captain\'s log, day 5. The Directorate ordered us to carry one sealed crate in Hold C. No scans. No questions.' },
      { who: 'LOG', text: 'Day 6. The crate is humming. Navigation keeps plotting a course to coordinates that do not exist.' },
      { who: 'LOG', text: 'If anyone reads this: the malfunction was not an accident. Something in that crate wanted out.' },
    ],
    breach: [
      { who: '071', text: 'The hull is torn open. Only the emergency field is holding the air in.' },
      { who: 'MERCY', text: 'Exposed power lines ahead. I recommend not touching them. I am not your warden.' },
    ],
    hold_c: [
      { who: 'MERCY', text: 'Cargo Hold C. Restricted. Whatever the Directorate is shipping, it is in here.' },
    ],
    cargo: [
      { who: '071', text: 'A Directorate seal... and under it, a symbol I have never seen.' },
      { who: 'MERCY', text: 'Crate origin: [NO MATCHING PLANET]. Cargo designation: [REDACTED].' },
      { who: '071', text: 'A planet that doesn\'t exist. Then why are they shipping pieces of it?' },
    ],
    warden_intro: [
      { who: 'THE WARDEN', text: 'PRISONER 071. YOU ARE OUTSIDE YOUR CELL.' },
      { who: 'THE WARDEN', text: 'RETURN IMMEDIATELY. COMPLIANCE IS MERCY.' },
      { who: '071', text: 'Your ship is falling apart. Move.' },
      { who: 'THE WARDEN', text: 'NONCOMPLIANCE LOGGED. CORRECTIVE FORCE AUTHORIZED.' },
    ],
    warden_defeated: [
      { who: 'THE WARDEN', text: 'UNIT W-0... FAILING... PRISONER... ESCAPED...' },
      { who: 'MERCY', text: 'The Warden\'s energy blade is still active. You may find it more useful than your cuffs.' },
    ],
    blade: [
      { who: '071', text: 'The Warden\'s blade. Still warm.' },
      { who: 'MERCY', text: 'Energy Blade linked to your cuffs. It cuts fused conduits. Hold the strike button to overcharge it.' },
      { who: 'MERCY', text: 'The escape pods are past the conduit. Hurry. I have very little ship left.' },
    ],
    ending: [
      { who: 'MERCY', text: 'Escape pod three armed. Launching in ten... nine... I will skip the rest.' },
      { do: 'launch' },
      { who: 'DIRECTORATE', text: 'Prisoner 071. Your survival has been noted.' },
      { who: 'DIRECTORATE', text: 'The IRON MERCY was expendable. You are not. Not yet.' },
      { who: 'DIRECTORATE', text: 'Your expedition begins now. Coordinates uploaded: VEYRA-9. Recover the energy cores. Ask no questions.' },
      { who: '071', text: '...And the crate? The planet that isn\'t on any map?' },
      { who: 'DIRECTORATE', text: '[TRANSMISSION ENDED]' },
    ],
  },

  // Short non-blocking lines shown as subtitles during play.
  barks: {
    cell_open: { who: 'MERCY', text: 'Go left, and you will find a wall. Go right.' },
    phase2: { who: 'THE WARDEN', text: 'LETHAL FORCE AUTHORIZED. THE DIRECTORATE THANKS YOU FOR YOUR SACRIFICE.' },
    conduit_locked: { who: '071', text: 'My cuffs won\'t even scratch that conduit.' },
    conduit_cut: { who: 'MERCY', text: 'Conduit severed. Escape pods ahead.' },
  },

  endCard: {
    title: 'PROLOGUE COMPLETE',
    lines: [
      'The escape pod drifts toward Veyra-9.',
      'Somewhere beyond it, a planet erased from every map is waiting.',
      'THE LOST PLANET — Chapter 1 coming next.',
    ],
  },
};
