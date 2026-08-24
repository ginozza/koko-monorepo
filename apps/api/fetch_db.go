
package main
import (
	"database/sql"
	"encoding/json"
	"fmt"
	_ "github.com/lib/pq"
)
func main() {
	db, _ := sql.Open("postgres", "postgres://koko:koko@localhost:5432/koko?sslmode=disable")
	var payload []byte
	db.QueryRow("SELECT payload FROM lms_content_catalog WHERE id = 'default'").Scan(&payload)
	var courses []map[string]interface{}
	json.Unmarshal(payload, &courses)
	for _, c := range courses {
		fmt.Println(c["id"], c["status"], c["subtitle"], c["description"])
	}
}

