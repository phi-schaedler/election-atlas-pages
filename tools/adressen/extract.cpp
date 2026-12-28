#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstring>
#include <osmium/handler.hpp>
#include <osmium/io/pbf_input.hpp>
#include <osmium/io/reader.hpp>
#include <osmium/visitor.hpp>
#include <stdexcept>
#include <string>
#include <sys/mman.h>
#include <vector>
// Germany extract sorted by type and id. Store coordinates to six decimals in the low 48 bits.
// Index each 65536-ID group separately so even sparse node identifiers fit into memory.
struct Reader : osmium::handler::Handler {
  static constexpr size_t limit = 950000000;
  uint64_t *coords = (uint64_t *)mmap(nullptr, limit * 8, PROT_READ | PROT_WRITE,
                                      MAP_PRIVATE | MAP_ANONYMOUS, -1, 0);
  std::vector<uint32_t> ix;
  size_t n = 0, nn = 0, nw = 0, miss = 0, skip = 0;
  uint64_t prev = 0;
  static const char *tag(const osmium::TagList &t, const char *k) {
    return t.get_value_by_key(k, "");
  }
  void emit(const osmium::TagList &t, int x, int y, bool node) {
    auto num = tag(t, "addr:housenumber");
    if (!*num)
      return;
    auto s = tag(t, "addr:street");
    if (!*s)
      s = tag(t, "addr:place");
    auto zip = tag(t, "addr:postcode"), town = tag(t, "addr:city"),
         country = tag(t, "addr:country");
    if (!*s || (*country && strcmp(country, "DE") && strcmp(country, "de") &&
                strcmp(country, "Deutschland"))) {
      ++skip;
      return;
    }
    for (auto p : {s, num, zip, town})
      if (strpbrk(p, "\n\t\r")) {
        ++skip;
        return;
      }
    fprintf(stdout, "%s\t%s\t%s\t%s\t%d\t%d\t%d\n", s, num, zip, town, x, y, (int)node);
    if (node)
      ++nn;
    else
      ++nw;
  }
  void node(const osmium::Node &o) {
    uint64_t id = o.positive_id();
    if (n >= limit || id <= prev || coords == (void *)-1)
      throw std::runtime_error("index bounds");
    prev = id;
    while (ix.size() <= id >> 16)
      ix.push_back(n);
    int x = (o.location().x() + 5) / 10, y = (o.location().y() + 5) / 10;
    if (x < 5800000 || x > 15100000 || y < 47200000 || y > 55200000)
      return;
    coords[n++] = ((id & 65535) << 48) | ((uint64_t)x << 24) | (uint64_t)(y - 46000000);
    if (!o.tags().empty())
      emit(o.tags(), x, y, true);
    if (n % 50000000 == 0)
      fprintf(stderr, "nodes %zu addresses %zu\n", n, nn);
  }
  bool loc(uint64_t id, int &x, int &y) const {
    auto i = id >> 16;
    if (i >= ix.size())
      return false;
    auto last = coords + (i + 1 < ix.size() ? ix[i + 1] : n);
    auto ptr = std::lower_bound(coords + ix[i], last, (id & 65535) << 48);
    if (ptr == last || *ptr >> 48 != (id & 65535))
      return false;
    x = (*ptr >> 24) & 0xffffff;
    y = (*ptr & 0xffffff) + 46000000;
    return true;
  }
  void way(const osmium::Way &w) {
    if (!*tag(w.tags(), "addr:housenumber"))
      return;
    auto &r = w.nodes();
    if (r.size() < 4 || !w.is_closed()) {
      ++skip;
      return;
    }
    int x0, y0;
    if (!loc(r.front().positive_ref(), x0, y0)) {
      ++miss;
      return;
    }
    double a = 0, cx = 0, cy = 0, px = 0, py = 0;
    for (size_t j = 1; j < r.size(); j++) {
      int x, y;
      if (!loc(r[j].positive_ref(), x, y)) {
        ++miss;
        return;
      }
      double nx = x - x0, ny = y - y0, cross = px * ny - py * nx;
      cx += (px + nx) * cross;
      cy += (py + ny) * cross;
      a += cross;
      px = nx;
      py = ny;
    }
    if (a == 0 || fabs(cx / a) > 300000 || fabs(cy / a) > 300000) {
      ++skip;
      return;
    }
    emit(w.tags(), x0 + lround(cx / (3 * a)), y0 + lround(cy / (3 * a)), false);
    if (nw % 2000000 == 0)
      fprintf(stderr, "ways %zu\n", nw);
  }
};
int main(int argc, char **argv) {
  if (argc != 2)
    return 2;
  Reader r;
  osmium::io::Reader f{argv[1], osmium::osm_entity_bits::node | osmium::osm_entity_bits::way,
                       osmium::io::read_meta::no};
  osmium::apply(f, r);
  f.close();
  fprintf(stderr, "finished nodes %zu house points %zu closed ways %zu missing %zu skip %zu\n", r.n,
          r.nn, r.nw, r.miss, r.skip);
  return ferror(stdout);
}
