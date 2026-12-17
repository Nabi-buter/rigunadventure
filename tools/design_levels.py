#!/usr/bin/env python3
"""Stage layouts. Painted with rectangles, then written to src/maps.js.

Legend
  .  snow       =  pavement   i  ice        ~  water     #  building   T  tree
  f  fence      r  rock       _  boiler floor  |  boiler wall
  p  start      H  heater     1-4 brazier (group)   ! @ $ %  gate (group 1-4)
  x  cracked ice   B  ice block   F  fish-bread   h  hot pack   v  vending machine
  P  sign       L  lamp       E  exit       S  snowman   o  snowball   w  wisp
  D  boss spawn X  boiler
"""
import json, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


class Map:
    def __init__(s, w, h, fill='#'):
        s.w, s.h = w, h
        s.g = [[fill] * w for _ in range(h)]

    def fill(s, x0, y0, x1, y1, ch):
        for y in range(y0, y1 + 1):
            for x in range(x0, x1 + 1):
                s.g[y][x] = ch

    def put(s, x, y, ch):
        assert 0 <= x < s.w and 0 <= y < s.h, (x, y)
        s.g[y][x] = ch

    def puts(s, ch, *pts):
        for x, y in pts:
            s.put(x, y, ch)

    def rows(s):
        return [''.join(r) for r in s.g]


maps = {}

# ============================================================ stage 1: frozen alley
m = Map(56, 30)
# zone A: back yard
m.fill(1, 14, 12, 27, '.')
m.fill(2, 22, 10, 23, '=')
m.puts('T', (1, 14), (2, 14), (11, 14), (12, 14), (1, 27), (12, 27), (7, 27), (12, 15))
m.puts('T', (1, 17), (2, 17), (3, 17))
m.puts('F', (2, 15))
m.puts('r', (3, 15))
m.puts('p', (5, 25))
m.puts('H', (8, 19))
m.puts('P', (4, 20))
m.puts('L', (10, 21))
m.puts('f', (1, 25), (2, 25), (3, 25))
# corridor A -> B, blocked by cracked ice
m.fill(13, 21, 16, 23, '=')
m.puts('x', (15, 21), (15, 22), (15, 23))
m.puts('P', (12, 20))
# zone B: street
m.fill(17, 12, 46, 27, '.')
m.fill(17, 19, 45, 23, '=')
m.puts('v', (24, 12))
m.puts('F', (18, 12))
m.puts('h', (29, 12))
m.puts('o', (22, 16), (28, 25), (32, 15))
m.puts('L', (20, 18), (26, 18), (32, 18), (23, 24), (29, 24), (42, 18))
m.puts('T', (17, 27), (18, 27), (25, 27), (26, 27), (35, 27), (46, 27), (46, 26))
# fenced garden with a fish, entered through cracked ice
m.puts('f', (31, 24), (32, 24), (33, 24), (34, 24), (31, 26), (31, 27), (34, 25), (34, 26))
m.puts('x', (31, 25))
m.puts('F', (33, 26))
m.puts('T', (32, 27), (33, 27), (34, 27))
# zone C: the first brazier
m.puts('H', (36, 14))
m.puts('1', (45, 25))
m.puts('P', (37, 17))
m.puts('o', (42, 14), (40, 26))
# alcove with a fish behind cracked ice
m.fill(47, 14, 48, 14, '.')
m.puts('x', (47, 14))
m.puts('F', (48, 14))
# gate north
m.fill(38, 2, 40, 11, '.')
m.puts('!', (38, 11), (39, 11), (40, 11))
# zone D: the rooftop square
m.fill(41, 2, 54, 9, '.')
m.fill(38, 5, 50, 6, '=')
m.puts('H', (39, 3))
m.puts('S', (46, 3), (50, 8))
m.puts('T', (44, 9), (45, 9), (53, 9), (41, 2), (42, 2))
m.puts('r', (48, 4), (47, 8))
m.puts('h', (43, 8))
m.puts('F', (54, 9))
m.puts('E', (53, 3))
m.puts('L', (52, 6))
maps['alley'] = m.rows()

# ============================================================ stage 2: frozen park
m = Map(60, 34, 'T')
# zone A: west bank
m.fill(1, 16, 19, 32, '.')
m.fill(1, 1, 19, 15, 'T')
m.fill(2, 30, 12, 31, '=')
m.puts('p', (4, 30))
m.puts('H', (3, 27))
m.puts('P', (7, 28))
m.puts('B', (8, 24), (14, 20), (5, 19))
m.puts('r', (14, 25))
m.puts('L', (10, 29))
m.puts('T', (1, 16), (2, 16), (18, 16), (19, 16), (19, 17), (1, 32), (16, 32), (17, 32))
m.puts('F', (2, 17))
m.puts('x', (3, 17))
m.puts('T', (3, 16), (4, 16), (4, 18), (3, 18), (1, 18), (2, 18))
m.puts('o', (12, 18))
# the river
m.fill(20, 1, 21, 32, '~')
# zone B: skating pond
m.fill(22, 1, 40, 32, '.')
m.fill(25, 12, 38, 28, 'i')
m.fill(22, 29, 30, 30, '=')
m.puts('H', (23, 31))
m.puts('P', (25, 31))
m.puts('o', (28, 16), (34, 24), (36, 14))
m.puts('F', (31, 20))
m.puts('S', (26, 7), (36, 6))
m.puts('1', (23, 12), (39, 27))
m.puts('L', (24, 10), (39, 11), (31, 30))
m.puts('T', (22, 1), (23, 1), (39, 1), (40, 1), (22, 2), (40, 2), (33, 1), (34, 1))
m.puts('r', (30, 9), (31, 9), (24, 20), (39, 19))
m.puts('h', (38, 31))
# fish on a tiny ice island inside the pond, reachable by sliding
m.fill(30, 24, 32, 26, '~')
m.puts('i', (31, 25))
m.puts('F', (31, 25))
m.puts('B', (28, 25))
# gate to zone C
m.fill(41, 2, 41, 4, '!')
m.fill(41, 5, 41, 32, 'T')
m.fill(41, 1, 41, 1, 'T')
# zone C: the lake
m.fill(42, 1, 58, 32, '.')
m.fill(46, 11, 55, 21, '~')
m.fill(48, 13, 53, 19, '.')
m.puts('H', (43, 3))
m.puts('B', (50, 4), (44, 9))
m.puts('r', (51, 9))
m.puts('P', (45, 3))
m.puts('E', (50, 17))
m.puts('F', (53, 19))
m.puts('T', (48, 13), (53, 13))
m.puts('S', (44, 24), (57, 9))
m.puts('o', (49, 26), (56, 28))
m.puts('L', (47, 8), (54, 8))
m.puts('T', (58, 1), (57, 1), (42, 32), (43, 32), (58, 32), (58, 31))
# a cracked-ice cave in the south with a fish and hot pack
m.fill(44, 27, 56, 31, '.')
m.puts('f', (44, 29), (45, 29), (46, 29), (48, 29), (49, 29), (50, 29))
m.puts('f', (50, 30), (50, 31), (44, 30), (44, 31))
m.puts('x', (47, 29))
m.puts('F', (47, 31))
m.puts('h', (46, 31))
maps['park'] = m.rows()

# ============================================================ stage 3: blizzard hill
m = Map(64, 36, 'T')
# zone A: shelter at the bottom-left
m.fill(1, 26, 14, 34, '.')
m.puts('p', (4, 32))
m.puts('H', (6, 29))
m.puts('P', (3, 29))
m.puts('L', (10, 31))
m.puts('#', (12, 28), (12, 29), (13, 28), (13, 29))
m.puts('F', (1, 26))
m.puts('r', (2, 27))
# zone B: the open field, gusts push you east toward the ravine
m.fill(15, 20, 46, 34, '.')
m.fill(47, 20, 49, 34, '~')  # ravine
m.fill(50, 20, 62, 34, 'T')
# shelters: rock clusters and broken walls
for (x, y) in [(18, 31), (18, 30), (22, 25), (22, 26), (27, 32), (27, 31), (31, 23), (31, 24),
               (36, 29), (36, 30), (40, 24), (40, 25), (43, 31), (43, 32), (26, 21), (35, 21)]:
    m.put(x, y, 'r')
m.puts('#', (24, 28), (24, 29), (33, 26), (33, 27), (38, 33), (38, 34))
m.puts('1', (21, 27), (30, 33), (39, 22))
m.puts('w', (26, 28), (34, 31), (41, 28))
m.puts('h', (29, 22))
m.puts('F', (46, 34))
m.puts('L', (16, 24))
# gate north out of the field
m.fill(28, 13, 31, 19, '.')
m.puts('!', (28, 19), (29, 19), (30, 19), (31, 19))
m.puts('H', (16, 33))
# zone C: ruined houses on the hilltop, dark and windy
m.fill(4, 2, 46, 12, '.')
m.fill(28, 13, 31, 18, '=')
m.fill(6, 4, 10, 7, '#')
m.fill(14, 3, 18, 6, '#')
m.fill(14, 9, 20, 11, '#')
m.fill(36, 4, 41, 7, '#')
m.fill(24, 4, 30, 6, '#')
m.puts('.', (16, 6), (16, 5))
m.puts('x', (16, 6))
m.puts('F', (16, 5))
m.puts('H', (29, 13))
m.puts('2', (5, 10), (44, 3))
m.puts('w', (12, 8), (22, 8), (34, 9), (42, 10))
m.puts('S', (8, 2), (33, 3))
m.puts('F', (4, 2))
m.puts('h', (22, 2))
m.puts('L', (12, 3), (32, 11), (44, 11))
m.puts('r', (25, 9), (26, 9), (38, 10), (39, 10), (9, 11), (19, 2))
# a road east to the boiler house
m.fill(47, 3, 62, 8, '.')
m.fill(47, 5, 62, 6, '=')
m.puts('@', (47, 3), (47, 4), (47, 5), (47, 6), (47, 7), (47, 8))
m.puts('E', (61, 5))
m.puts('F', (62, 8))
m.puts('H', (52, 3))
m.puts('o', (56, 4), (58, 7))
m.puts('L', (55, 8), (60, 3))
m.fill(47, 9, 62, 19, 'T')
m.fill(47, 1, 62, 2, '#')
m.puts('T', (4, 12), (5, 12))
maps['blizzard'] = m.rows()

# ============================================================ stage 4: boiler room
m = Map(40, 22, '|')
m.fill(1, 6, 38, 20, '_')
m.fill(14, 6, 25, 7, '+')
m.puts('X', (19, 5))
m.puts('D', (19, 10))
m.puts('H', (19, 15))
m.puts('p', (19, 18))
m.puts('1', (5, 9), (34, 9), (5, 18), (34, 18))
maps['boiler'] = m.rows()

with open(os.path.join(ROOT, 'src', 'maps.js'), 'w') as fh:
    fh.write('// generated by tools/design_levels.py\nconst MAPS = ')
    fh.write(json.dumps(maps, indent=1))
    fh.write(';\n')
for k, rows in maps.items():
    print(k)
    print('\n'.join(rows))
