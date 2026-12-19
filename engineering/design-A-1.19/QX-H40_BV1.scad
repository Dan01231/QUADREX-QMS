// Own parts only. mm. Supplier valve represented by installation envelope, not copied internals.
$fn=96;
module heater(){color("silver")difference(){cylinder(d=4,h=16);translate([0,0,-.01])cylinder(d=3.4,h=16.02);}color("ivory")translate([0,0,1])difference(){cylinder(d=2.2,h=14);for(y=[-.4,.4])translate([0,y,-.01])cylinder(d=.4,h=14.02);}color("copper")for(i=[0:319])hull(){for(j=[i,i+1])let(t=j/320,a=360*20*t)translate([1.3906*cos(a),1.3906*sin(a),1+14*t])sphere(d=.13,$fn=8);}for(y=[-1.24,1.24])translate([0,y,15])cylinder(d=.5,h=7);}
module bracket(){difference(){union(){translate([0,-13,0])cube([89.52999999999999,26,3]);translate([0,-6,3])cube([3,12,53.699999999999996]);translate([-20,-18,56.699999999999996])cube([40,36,3]);}for(a=[45,135,225,315])translate([12.7*cos(a),12.7*sin(a),56.599999999999994])cylinder(d=5.5,h=3.2);for(y=[-5,5])translate([80.52999999999999,y,-.1])cylinder(d=5.5,h=3.2);}}
heater();translate([20,0,0])bracket();
