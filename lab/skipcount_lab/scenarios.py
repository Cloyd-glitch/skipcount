"""The test scenarios shared by the fixture maker and the Python tests."""

# name: (segments, keyword options)
VIDEO = {
    "jump_steady": ([("jump", 30, 2.5)], {}),
    "jump_with_rests": ([("jump", 10, 2.2), ("rest", 5), ("jump", 10, 2.8),
                         ("rest", 5), ("jump", 8, 2.5)], {}),
    "jump_fast": ([("jump", 15, 3.3)], {}),
    "jump_low_fps": ([("jump", 15, 2.5)], {"fps": 15.0}),
    "jump_dropped_frames": ([("jump", 20, 2.5)], {"drop": 0.08}),
    "stand_still": ([("rest", 20)], {}),
    "walk_in_place": ([("walk", 20)], {}),
    "jump_small": ([("jump", 20, 2.5)], {"amp": 0.025}),
}

AUDIO = {
    "single_unders": ([("jump", 30, 2.5)], {}),
    "double_unders": ([("jump", 20, 2.5)], {"style": "double"}),
    "single_with_rests": ([("jump", 10, 2.2), ("rest", 5), ("jump", 10, 2.8)], {}),
    "fan_noise_only": ([("rest", 20)], {"noise": 0.02}),
    "noisy_room": ([("jump", 20, 2.5)], {"noise": 0.02, "hum": 0.08}),
    "fast_double_unders": ([("jump", 15, 3.3)], {"style": "double"}),
}

# Scenarios the starter counter is known to get wrong. Fixing them is a Phase 3 exercise.
KNOWN_WEAK = {"jump_small"}
