const express = require("express");
const cors = require("cors");
const app = express();
require("dotenv").config();
const { MongoClient, ServerApiVersion, ObjectId } = require("mongodb");
const port = process.env.PORT || 3000;

// middleware
app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.b5ecy6m.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  },
});

async function run() {
  try {
    const queriesCollection = client.db("queriesDB").collection("queries");
    const recommendationCollection = client
      .db("queriesDB")
      .collection("recommendations");

    // post queries
    app.post("/queries", async (req, res) => {
      const query = req.body;
      query.createdAt = new Date();
      const result = await queriesCollection.insertOne(query);
      res.send(result);
    });

    // get queries
    app.get("/queries", async (req, res) => {
      try {
        const email = req.query.email;
        const query = email ? { email } : {};
        const result = await queriesCollection
          .find(query)
          .sort({ createdAt: -1 })
          .toArray();
        res.send(result);
      } catch (error) {
        res.status(500).send({ message: "Error fetching queries", error });
      }
    });

    // get by id
    app.get("/queries/:id", async (req, res) => {
      const id = req.params.id;
      const result = await queriesCollection.findOne({ _id: new ObjectId(id) });
      res.send(result);
    });

    // update q query
    app.put("/queries/:id", async (req, res) => {
      const id = req.params.id;
      const updateQuery = req.body;
      const result = await queriesCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updateQuery }
      );
      res.send(result);
    });

    // app.delete
    app.delete("/queries/:id", async (req, res) => {
      const id = req.params.id;
      const query = { _id: new ObjectId(id) };
      const result = await queriesCollection.deleteOne(query);
      res.send(result);
    });


    // POST: Add a recommendation
    app.post("/recommendations", async (req, res) => {
      try {
        const recommendation = req.body;
        const result = await recommendationCollection.insertOne(recommendation);

        // Increment recommendationCount for the query
        await queriesCollection.updateOne(
          { _id: new ObjectId(recommendation.queryId) },
          { $inc: { recommendationCount: 1 } }
        );

        res.send({ success: true, insertedId: result.insertedId });
      } catch (error) {
        console.error(error);
        res
          .status(500)
          .send({ success: false, message: "Failed to add recommendation." });
      }
    });

    // GET: Get recommendations for a specific query
    app.get("/recommendations", async (req, res) => {
      try {
        const queryId = req.query.queryId;
        if (!queryId)
          return res.status(400).send({ message: "Query ID is required" });

        const recommendations = await recommendationCollection
          .find({ queryId })
          .sort({ createdAt: -1 })
          .toArray();

        res.send(recommendations);
      } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Failed to fetch recommendations." });
      }
    });

     // GET: My recommendations by current user email
    app.get("/my-recommendations", async (req, res) => {
      try {
        const email = req.query.email;
        if (!email) return res.status(400).send({ message: "Email required" });

        const result = await recommendationCollection
          .find({ recommenderEmail: email })
          .sort({ createdAt: -1 })
          .toArray();

        res.send(result);
      } catch (error) {
        console.error(error);
        res
          .status(500)
          .send({ message: "Failed to fetch your recommendations." });
      }
    });

    
    // GET: All recommendations 
    app.get("/recommendations/for-my-queries", async (req, res) => {
      try {
        const email = req.query.email;
        if (!email) return res.status(400).send({ message: "Email required" });

        const recommendations = await recommendationCollection
          .find({
            userEmail: email, 
            recommenderEmail: { $ne: email },
          })
          .sort({ createdAt: -1 })
          .toArray();

        res.send(recommendations);
      } catch (error) {
        console.error("Error fetching recommendations for your queries", error);
        res.status(500).send({ message: "Server error while fetching data." });
      }
    });

     // DELETE: Delete a recommendation
    app.delete("/recommendations/:id", async (req, res) => {
      try {
        const id = req.params.id;
        const recommendation = await recommendationCollection.findOne({
          _id: new ObjectId(id),
        });
        if (!recommendation)
          return res.status(404).send({ message: "Recommendation not found" });

        const deleteResult = await recommendationCollection.deleteOne({
          _id: new ObjectId(id),
        });

        if (deleteResult.deletedCount > 0) {
          await queriesCollection.updateOne(
            { _id: new ObjectId(recommendation.queryId) },
            { $inc: { recommendationCount: -1 } }
          );
        }

        res.send({ success: true });
      } catch (error) {
        console.error(error);
        res.status(500).send({ message: "Failed to delete recommendation." });
      }
    });






    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log(
      "Pinged your deployment. You successfully connected to MongoDB!"
    );
  } finally {
    // Ensures that the client will close when you finish/error
  }
}
run().catch(console.dir);

app.get("/", (req, res) => {
  res.send("Product server is runnig");
});

app.listen(port, () => {
  console.log(`new product server is runnign ${port}`);
});
